const express = require("express");
const https = require("https");
const router = express.Router();
const pool = require("../db");

/* =========================
   HELPERS
   ========================= */

function cleanJsonText(text) {
  if (!text || typeof text !== "string") return "";

  return text
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();
}

function extractJsonObject(text) {
  if (!text || typeof text !== "string") return null;

  const cleaned = cleanJsonText(text);
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  return cleaned.slice(firstBrace, lastBrace + 1);
}

function extractResponseText(data) {
  if (!data) return "";

  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  if (Array.isArray(data.output)) {
    const parts = [];

    for (const item of data.output) {
      if (!item || !Array.isArray(item.content)) continue;

      for (const contentItem of item.content) {
        if (
          contentItem &&
          (contentItem.type === "output_text" || contentItem.type === "text") &&
          typeof contentItem.text === "string"
        ) {
          parts.push(contentItem.text);
        }
      }
    }

    return parts.join("\n").trim();
  }

  return "";
}

function parseStoredList(value) {
  if (!value) return [];

  if (Array.isArray(value)) return value;

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeArray(value) {
  if (!value) return [];

  if (Array.isArray(value)) {
    return value
      .map((item) => String(item).trim())
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/\n|,|;/)
      .map((item) => item.replace(/^[-•\d.)\s]+/, "").trim())
      .filter(Boolean);
  }

  return [];
}

function callOpenAI({
  instructions,
  input,
  temperature = 0.5,
  max_output_tokens = 900,
}) {
  return new Promise((resolve, reject) => {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return reject(new Error("Missing OPENAI_API_KEY in server environment"));
    }

    const payload = JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      instructions,
      input,
      temperature,
      max_output_tokens,
    });

    const req = https.request(
      {
        hostname: "api.openai.com",
        path: "/v1/responses",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          "Content-Length": Buffer.byteLength(payload),
        },
      },
      (res) => {
        let raw = "";

        res.on("data", (chunk) => {
          raw += chunk;
        });

        res.on("end", () => {
          try {
            const data = JSON.parse(raw);

            if (res.statusCode >= 400) {
              return reject(
                new Error(
                  data?.error?.message ||
                    `OpenAI request failed with status ${res.statusCode}`,
                ),
              );
            }

            const text = extractResponseText(data);

            if (!text) {
              return reject(new Error("OpenAI returned an empty response"));
            }

            resolve(text);
          } catch {
            reject(new Error("Failed to parse OpenAI response"));
          }
        });
      },
    );

    req.on("error", (error) => reject(error));
    req.write(payload);
    req.end();
  });
}

/* =========================
   DATABASE SETUP
   ========================= */

async function ensureAiResultsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ai_results (
      id SERIAL PRIMARY KEY,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      summary TEXT,
      characters TEXT,
      recommendations TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function ensureChatMessagesTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
      message TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

/* =========================
   DATABASE FUNCTIONS
   ========================= */

async function getBookById(bookId) {
  const result = await pool.query(
    `
      SELECT
        books.*,
        libraries.name AS library_name
      FROM books
      LEFT JOIN libraries ON books.library_id = libraries.id
      WHERE books.id = $1
    `,
    [bookId],
  );

  return result.rows[0] || null;
}

async function getLatestAIResult(bookId) {
  await ensureAiResultsTable();

  const result = await pool.query(
    `
      SELECT *
      FROM ai_results
      WHERE book_id = $1
      ORDER BY created_at DESC, id DESC
      LIMIT 1
    `,
    [bookId],
  );

  return result.rows[0] || null;
}

async function saveAIResult(bookId, summary, characters, recommendations) {
  await ensureAiResultsTable();

  const existing = await getLatestAIResult(bookId);

  if (existing) {
    const updated = await pool.query(
      `
        UPDATE ai_results
        SET
          summary = $1,
          characters = $2,
          recommendations = $3,
          created_at = CURRENT_TIMESTAMP
        WHERE id = $4
        RETURNING *
      `,
      [
        summary,
        JSON.stringify(characters),
        JSON.stringify(recommendations),
        existing.id,
      ],
    );

    return updated.rows[0];
  }

  const inserted = await pool.query(
    `
      INSERT INTO ai_results (book_id, summary, characters, recommendations)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `,
    [
      bookId,
      summary,
      JSON.stringify(characters),
      JSON.stringify(recommendations),
    ],
  );

  return inserted.rows[0];
}

async function getChatHistory(userId, bookId) {
  await ensureChatMessagesTable();

  const result = await pool.query(
    `
      SELECT id, user_id, book_id, role, message, created_at
      FROM chat_messages
      WHERE user_id = $1 AND book_id = $2
      ORDER BY id ASC
    `,
    [userId, bookId],
  );

  return result.rows;
}

async function saveChatPair(userId, bookId, userMessage, assistantMessage) {
  await ensureChatMessagesTable();

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `
        INSERT INTO chat_messages (user_id, book_id, role, message)
        VALUES ($1, $2, 'user', $3)
      `,
      [userId, bookId, userMessage],
    );

    await client.query(
      `
        INSERT INTO chat_messages (user_id, book_id, role, message)
        VALUES ($1, $2, 'assistant', $3)
      `,
      [userId, bookId, assistantMessage],
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function clearChatHistory(userId, bookId) {
  await ensureChatMessagesTable();

  await pool.query(
    `
      DELETE FROM chat_messages
      WHERE user_id = $1 AND book_id = $2
    `,
    [userId, bookId],
  );
}

/* =========================
   AI CONTEXT
   ========================= */

function buildBookContext(book, aiResult) {
  const characters = parseStoredList(aiResult?.characters);
  const recommendations = parseStoredList(aiResult?.recommendations);

  return `
BOOK DATA
---------
Title: ${book.title || "Unknown"}
Author: ${book.author || "Unknown"}
Language: ${book.language || "Unknown"}
Genre: ${book.genre || "Unknown"}
Estimated Reading Time: ${book.estimated_read_time || "Unknown"}
Library: ${book.library_name || "Unknown"}

DESCRIPTION
-----------
${book.description || "No description available."}

AI SUMMARY
----------
${aiResult?.summary || "No AI summary generated yet."}

CHARACTERS / IMPORTANT FIGURES
------------------------------
${
  characters.length
    ? characters.map((character) => `- ${character}`).join("\n")
    : "No characters extracted yet."
}

RECOMMENDATIONS
---------------
${
  recommendations.length
    ? recommendations.map((item) => `- ${item}`).join("\n")
    : "No recommendations generated yet."
}
  `.trim();
}

function buildSmartInstructions(book) {
  let instructions = `
  
You are an intelligent book companion inside a web app called BookMind AI.

Your role:
- Help users understand the selected book clearly.
- Answer only about the selected book.
- Use the provided book context as your main source.
- If the available context is limited, say the answer is based on the available metadata and generated insights.
- Do not pretend you have full book text if it was not provided.

Response style:
- Be clear, helpful, and academic.
- Keep answers easy to study.
- Avoid very long paragraphs.
- Use short sections when the answer is complex.
- Use bullet points for characters, themes, lessons, or recommendations.
- If the question is simple, answer naturally and briefly.
- If the question asks for analysis, structure the answer.

Safety and accuracy:
- Do not invent exact quotes, scenes, chapters, page numbers, or events unless they are clearly provided in the context.
- If the user asks for something not supported by the available context, explain the limitation politely.
- Stay focused on the selected book.

Important:
- This is a senior project book assistant, so responses should feel professional, reliable, and useful.
  `.trim();

  const language = (book.language || "").toLowerCase();
  const genre = (book.genre || "").toLowerCase();

  if (language.includes("arabic")) {
    instructions += `

Language rule:
- The selected book language is Arabic.
- If the user writes in Arabic, answer in Arabic.
- If the user writes in English, answer in English unless they ask for Arabic.
- You may explain Arabic titles, authors, and themes naturally.
    `.trim();
  }

  if (genre.includes("autobiography")) {
    instructions += `

Genre rule:
- This book is autobiographical.
- Focus on life experience, personal development, important events, struggles, identity, and lessons.
- Characters may mean real people, central figures, or the narrator/persona.
    `.trim();
  }

  if (genre.includes("philosophy")) {
    instructions += `

Genre rule:
- This book is philosophical.
- Focus on ideas, meanings, themes, wisdom, values, interpretation, and worldview.
- Explain abstract ideas in simple language.
    `.trim();
  }

  if (genre.includes("self")) {
    instructions += `

Genre rule:
- This book is self-development or self-help.
- Focus on habits, lessons, practical advice, mindset, and personal improvement.
- When useful, give actionable takeaways.
    `.trim();
  }

  if (genre.includes("fiction") || genre.includes("novel")) {
    instructions += `

Genre rule:
- This book is fiction or a novel.
- Focus on plot meaning, characters, themes, conflict, symbolism, and narrative message.
- Avoid inventing plot details not found in the context.
    `.trim();
  }

  return instructions;
}

/* =========================
   ROUTES
   ========================= */

router.get("/book/:bookId/context", async (req, res) => {
  try {
    const { bookId } = req.params;

    if (isNaN(bookId)) {
      return res.status(400).json({ error: "Invalid book ID" });
    }

    const book = await getBookById(Number(bookId));

    if (!book) {
      return res.status(404).json({ error: "Book not found" });
    }

    const ai = await getLatestAIResult(Number(bookId));

    res.json({ book, ai });
  } catch (error) {
    console.error("Context error:", error.message);
    res.status(500).json({ error: "Failed to load AI context" });
  }
});

router.get("/book/:bookId/history/:userId", async (req, res) => {
  try {
    const { bookId, userId } = req.params;

    if (isNaN(bookId) || isNaN(userId)) {
      return res.status(400).json({ error: "Invalid book ID or user ID" });
    }

    const history = await getChatHistory(Number(userId), Number(bookId));

    res.json({
      history: history.map((item) => ({
        id: item.id,
        role: item.role,
        text: item.message,
        created_at: item.created_at,
      })),
    });
  } catch (error) {
    console.error("History fetch error:", error.message);
    res.status(500).json({ error: "Failed to load chat history" });
  }
});

router.delete("/book/:bookId/history/:userId", async (req, res) => {
  try {
    const { bookId, userId } = req.params;

    if (isNaN(bookId) || isNaN(userId)) {
      return res.status(400).json({ error: "Invalid book ID or user ID" });
    }

    await clearChatHistory(Number(userId), Number(bookId));

    res.json({ message: "Chat history cleared successfully" });
  } catch (error) {
    console.error("History clear error:", error.message);
    res.status(500).json({ error: "Failed to clear chat history" });
  }
});

router.post("/book/:bookId/analyze", async (req, res) => {
  try {
    const { bookId } = req.params;

    if (isNaN(bookId)) {
      return res.status(400).json({ error: "Invalid book ID" });
    }

    const book = await getBookById(Number(bookId));

    if (!book) {
      return res.status(404).json({ error: "Book not found" });
    }

    const instructions = `
You are a JSON-only book analysis engine for BookMind AI.

CRITICAL OUTPUT RULES:
- Return ONLY one valid JSON object.
- Do NOT use markdown.
- Do NOT use code fences.
- Do NOT write explanations before or after the JSON.
- Do NOT use trailing commas.
- All JSON values must use double quotes.
- "characters" must be an array of strings.
- "recommendations" must be an array of strings.
- If the book has no fictional characters, use important figures, narrator, society, family, or central personas instead.

Required JSON shape:
{
  "summary": "A clear paragraph summary.",
  "characters": ["Character or important figure 1", "Character or important figure 2", "Character or important figure 3"],
  "recommendations": ["Recommendation 1", "Recommendation 2", "Recommendation 3"]
}
    `.trim();

    const genre = (book.genre || "").toLowerCase();
    const language = (book.language || "").toLowerCase();

    let extraGuidance = "";

    if (language.includes("arabic")) {
      extraGuidance += `
The book language is Arabic. You may mention Arabic cultural/literary context when useful, but still return valid JSON only.
      `;
    }

    if (genre.includes("autobiography")) {
      extraGuidance += `
This is an autobiography. For "characters", include the narrator/author and important real people, social forces, family, teachers, or institutions if relevant.
      `;
    }

    if (genre.includes("philosophy")) {
      extraGuidance += `
This is a philosophical book. Focus the summary on ideas, wisdom, values, spirituality, and interpretation.
      `;
    }

    if (genre.includes("novel") || genre.includes("fiction")) {
      extraGuidance += `
This is a novel/fiction book. Focus on themes, conflict, identity, society, and possible narrative message.
      `;
    }

    const input = `
Analyze this book and return the required JSON object only.

BOOK INFORMATION:
Title: ${book.title || "Unknown"}
Author: ${book.author || "Unknown"}
Language: ${book.language || "Unknown"}
Genre: ${book.genre || "Unknown"}
Description: ${book.description || "No description available."}

EXTRA GUIDANCE:
${extraGuidance || "No extra guidance."}
    `.trim();

    const rawText = await callOpenAI({
      instructions,
      input,
      temperature: 0.2,
      max_output_tokens: 1000,
    });

    const jsonText = extractJsonObject(rawText);

    if (!jsonText) {
      console.error("AI raw response without JSON object:", rawText);
      return res.status(500).json({
        error: "AI returned invalid JSON",
        raw: rawText,
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (error) {
      console.error("AI JSON parse error:", error.message);
      console.error("AI raw response:", rawText);
      console.error("Extracted JSON text:", jsonText);

      return res.status(500).json({
        error: "AI returned invalid JSON",
        raw: rawText,
      });
    }

    const summary =
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : "No summary generated.";

    const characters = normalizeArray(parsed.characters).slice(0, 8);
    const recommendations = normalizeArray(parsed.recommendations).slice(0, 8);

    const saved = await saveAIResult(
      Number(bookId),
      summary,
      characters,
      recommendations,
    );

    res.json({
      message: "AI insights generated successfully",
      ai: saved,
    });
  } catch (error) {
    console.error("Analyze error:", error.message);
    res.status(500).json({
      error: error.message || "Failed to generate AI insights",
    });
  }
});

router.post("/book/:bookId/message", async (req, res) => {
  try {
    const { bookId } = req.params;
    const { question, history = [], userId = null } = req.body;

    if (isNaN(bookId)) {
      return res.status(400).json({ error: "Invalid book ID" });
    }

    if (!question || !question.trim()) {
      return res.status(400).json({ error: "Question is required" });
    }

    const numericBookId = Number(bookId);
    const numericUserId = userId && !isNaN(userId) ? Number(userId) : null;

    const book = await getBookById(numericBookId);

    if (!book) {
      return res.status(404).json({ error: "Book not found" });
    }

    const aiResult = await getLatestAIResult(numericBookId);
    const context = buildBookContext(book, aiResult);

    const compactHistory = Array.isArray(history)
      ? history
          .slice(-10)
          .map((msg) => {
            const role = msg?.role === "assistant" ? "Assistant" : "User";
            const text = typeof msg?.text === "string" ? msg.text : "";
            return `${role}: ${text}`;
          })
          .join("\n")
      : "";

    const instructions = buildSmartInstructions(book);

    const input = `
BOOK CONTEXT
============
${context}

RECENT CHAT
===========
${compactHistory || "No previous chat history."}

USER QUESTION
=============
${question.trim()}
    `.trim();

    const answer = await callOpenAI({
      instructions,
      input,
      temperature: 0.55,
      max_output_tokens: 750,
    });

    if (numericUserId) {
      await saveChatPair(numericUserId, numericBookId, question.trim(), answer);
    }

    res.json({
      answer,
      saved: Boolean(numericUserId),
    });
  } catch (error) {
    console.error("Message error:", error.message);
    res.status(500).json({
      error: error.message || "Failed to generate AI response",
    });
  }
});

module.exports = router;