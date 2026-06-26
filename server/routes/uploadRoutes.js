const express = require("express");
const multer = require("multer");
const https = require("https");
const path = require("path");
const fs = require("fs");

const pool = require("../db");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

/* =========================
   CONFIG
   ========================= */

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:5000";

const MAX_BOOK_FILE_SIZE_MB = 25;
const MAX_BOOK_FILE_SIZE_BYTES = MAX_BOOK_FILE_SIZE_MB * 1024 * 1024;

const MAX_COVER_FILE_SIZE_MB = 3;
const MAX_COVER_FILE_SIZE_BYTES = MAX_COVER_FILE_SIZE_MB * 1024 * 1024;

const ALLOWED_BOOK_MIME_TYPES = ["application/pdf", "text/plain"];
const ALLOWED_BOOK_EXTENSIONS = [".pdf", ".txt"];

const COVER_UPLOAD_DIR = path.join(
  __dirname,
  "../uploads/uploaded-book-covers"
);

/* =========================
   PDF.JS LOADER
   ========================= */

let pdfjsPromise = null;

function getPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist/legacy/build/pdf.mjs");
  }

  return pdfjsPromise;
}

/* =========================
   SETUP
   ========================= */

function ensureDirectory(dirPath) {
  if (fs.existsSync(dirPath) && !fs.lstatSync(dirPath).isDirectory()) {
    fs.unlinkSync(dirPath);
  }

  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

ensureDirectory(COVER_UPLOAD_DIR);

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS uploaded_books (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      title TEXT,
      author TEXT,
      language TEXT,
      original_filename TEXT,
      file_type TEXT,
      extracted_text TEXT,
      summary TEXT,
      characters TEXT,
      cover_url TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE uploaded_books
    ADD COLUMN IF NOT EXISTS cover_url TEXT
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_uploaded_books_user_id
    ON uploaded_books(user_id)
  `);
}

/* =========================
   HELPERS
   ========================= */

function getUserId(req) {
  return req.user?.id || req.user?.userId;
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isValidId(value) {
  return value && !Number.isNaN(Number(value));
}

function getFileExtension(file) {
  return path.extname(file?.originalname || "").toLowerCase();
}

function isBookFile(file) {
  const extension = getFileExtension(file);

  return (
    ALLOWED_BOOK_MIME_TYPES.includes(file.mimetype) ||
    ALLOWED_BOOK_EXTENSIONS.includes(extension)
  );
}

function isValidImageUrl(value) {
  if (!value || typeof value !== "string") return false;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function buildCoverUrl(filename) {
  return `${API_BASE_URL}/uploads/uploaded-book-covers/${filename}`;
}

function getLocalCoverPathFromUrl(coverUrl) {
  if (!coverUrl || typeof coverUrl !== "string") return null;

  const marker = "/uploads/uploaded-book-covers/";
  const markerIndex = coverUrl.indexOf(marker);

  if (markerIndex === -1) return null;

  const filename = coverUrl.slice(markerIndex + marker.length);

  if (!filename || filename.includes("/") || filename.includes("\\")) {
    return null;
  }

  return path.join(COVER_UPLOAD_DIR, filename);
}

function deleteLocalCoverIfExists(coverUrl) {
  try {
    const filePath = getLocalCoverPathFromUrl(coverUrl);

    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error("Failed to delete local cover file:", error.message);
  }
}

function sendError(res, error, fallbackMessage = "Something went wrong.") {
  return res.status(error.statusCode || 500).json({
    message: error.message || fallbackMessage,
  });
}

/* =========================
   MULTER
   ========================= */

const bookUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_BOOK_FILE_SIZE_BYTES,
  },
  fileFilter: (req, file, cb) => {
    if (!isBookFile(file)) {
      return cb(
        new Error(
          `Only TXT and PDF files are allowed. Max size is ${MAX_BOOK_FILE_SIZE_MB} MB.`
        )
      );
    }

    cb(null, true);
  },
});

const coverUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, COVER_UPLOAD_DIR),
    filename: (req, file, cb) => {
      const extension = path.extname(file.originalname || "").toLowerCase();
      const safeExtension = extension || ".jpg";
      const filename = `${Date.now()}-${Math.round(
        Math.random() * 1e9
      )}${safeExtension}`;

      cb(null, filename);
    },
  }),
  limits: {
    fileSize: MAX_COVER_FILE_SIZE_BYTES,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype?.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed."));
    }
  },
});

function handleBookUpload(req, res, next) {
  bookUpload.single("file")(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message: `File is too large. Max size is ${MAX_BOOK_FILE_SIZE_MB} MB.`,
      });
    }

    return res.status(400).json({
      message:
        error.message ||
        `Only TXT and PDF files are allowed. Max size is ${MAX_BOOK_FILE_SIZE_MB} MB.`,
    });
  });
}

function handleCoverUpload(req, res, next) {
  coverUpload.single("cover")(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message: `Cover image is too large. Max size is ${MAX_COVER_FILE_SIZE_MB} MB.`,
      });
    }

    return res.status(400).json({
      message: error.message || "Cover upload failed.",
    });
  });
}

/* =========================
   TEXT EXTRACTION
   ========================= */

async function extractTextFromPdfBuffer(buffer) {
  const pdfjs = await getPdfjs();

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    disableWorker: true,
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
  const pages = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();

    const pageText = textContent.items
      .map((item) => item.str || "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (pageText) pages.push(pageText);
  }

  return pages.join("\n\n").trim();
}

async function extractTextFromFile(file) {
  if (!file) {
    const error = new Error("No file uploaded.");
    error.statusCode = 400;
    throw error;
  }

  const extension = getFileExtension(file);

  if (file.mimetype === "text/plain" || extension === ".txt") {
    const text = file.buffer.toString("utf-8").trim();

    if (!text) {
      const error = new Error("The TXT file is empty.");
      error.statusCode = 400;
      throw error;
    }

    return text;
  }

  if (file.mimetype === "application/pdf" || extension === ".pdf") {
    try {
      const text = await extractTextFromPdfBuffer(file.buffer);

      if (!text || text.length < 20) {
        const error = new Error(
          "This PDF was uploaded, but no readable selectable text was found. If it is scanned or image-based, OCR is required."
        );

        error.statusCode = 400;
        throw error;
      }

      return text;
    } catch (error) {
      console.error("PDF extraction error:", error.message);

      if (error.statusCode) throw error;

      const pdfError = new Error(
        "Could not read this PDF. Please upload a valid text-based PDF where the text can be selected/copied."
      );

      pdfError.statusCode = 400;
      throw pdfError;
    }
  }

  const error = new Error(
    `Only TXT and PDF files are allowed. Max size is ${MAX_BOOK_FILE_SIZE_MB} MB.`
  );

  error.statusCode = 400;
  throw error;
}

/* =========================
   AI HELPERS
   ========================= */

function cleanJsonText(text) {
  return typeof text === "string"
    ? text.replace(/```json/g, "").replace(/```/g, "").trim()
    : "";
}

function extractJsonObject(text) {
  const cleaned = cleanJsonText(text);
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");

  if (first === -1 || last === -1 || last <= first) return null;

  return cleaned.slice(first, last + 1);
}

function extractResponseText(data) {
  if (!data) return "";

  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  if (!Array.isArray(data.output)) return "";

  return data.output
    .flatMap((item) => item?.content || [])
    .filter(
      (item) =>
        item &&
        (item.type === "output_text" || item.type === "text") &&
        typeof item.text === "string"
    )
    .map((item) => item.text)
    .join("\n")
    .trim();
}

function safeJsonParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeCharacters(value) {
  if (!Array.isArray(value)) return [];

  return value
    .filter((item) => item && typeof item === "object")
    .map((item, index) => ({
      name: normalizeText(item.name) || `Character ${index + 1}`,
      role: normalizeText(item.role) || "",
    }))
    .slice(0, 10);
}

function callOpenAI({
  instructions,
  input,
  temperature = 0.4,
  max_output_tokens = 1200,
}) {
  return new Promise((resolve, reject) => {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return reject(new Error("Missing OPENAI_API_KEY in server environment."));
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
      (response) => {
        let raw = "";

        response.on("data", (chunk) => {
          raw += chunk;
        });

        response.on("end", () => {
          try {
            const data = JSON.parse(raw);

            if (response.statusCode >= 400) {
              return reject(
                new Error(
                  data?.error?.message ||
                    `OpenAI request failed with status ${response.statusCode}`
                )
              );
            }

            const text = extractResponseText(data);

            if (!text) {
              return reject(new Error("OpenAI returned an empty response."));
            }

            resolve(text);
          } catch {
            reject(new Error("Failed to parse OpenAI response."));
          }
        });
      }
    );

    req.setTimeout(90000, () => {
      req.destroy(new Error("OpenAI request timed out."));
    });

    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

async function generateUploadedBookInsights({ title, author, language, text }) {
  const isArabic = language === "AR";
  const limitedText = text.slice(0, 14000);

  const instructions = isArabic
    ? `
أنت محرك تحليل كتب احترافي داخل منصة BookMind AI.
أعد JSON صحيح فقط بدون Markdown أو شرح خارجي.
يجب أن تكون النتيجة باللغة العربية.
إذا لم يكن الكتاب رواية، اعتبر characters أفكارًا رئيسية أو مفاهيم أساسية.

الشكل المطلوب:
{
  "summary": "ملخص احترافي وواضح للكتاب",
  "characters": [
    {
      "name": "اسم الشخصية أو الفكرة أو المفهوم",
      "role": "الدور أو الأهمية داخل الكتاب"
    }
  ]
}
    `.trim()
    : `
You are a professional book analysis engine inside BookMind AI.
Return valid JSON only. Do not use Markdown or extra explanation.
If the book is not fiction, treat characters as key figures, concepts, ideas, or central themes.

Required shape:
{
  "summary": "A clear professional summary of the book",
  "characters": [
    {
      "name": "Character, key figure, concept, or idea name",
      "role": "Role or importance inside the book"
    }
  ]
}
    `.trim();

  const input = isArabic
    ? `
حلل هذا الكتاب بناءً على النص المستخرج.

العنوان: ${title || "غير معروف"}
المؤلف: ${author || "غير معروف"}
اللغة: ${language || "غير معروفة"}

النص المستخرج:
${limitedText}
    `.trim()
    : `
Analyze this uploaded book using the extracted text.

Title: ${title || "Unknown"}
Author: ${author || "Unknown"}
Language: ${language || "Unknown"}

Extracted text:
${limitedText}
    `.trim();

  const rawText = await callOpenAI({
    instructions,
    input,
    temperature: 0.25,
    max_output_tokens: 1400,
  });

  const jsonText = extractJsonObject(rawText);
  const parsed = jsonText ? safeJsonParse(jsonText) : null;

  if (!parsed || typeof parsed !== "object") {
    console.error("AI invalid response:", rawText);
    throw new Error("AI returned invalid JSON.");
  }

  const summary = normalizeText(parsed.summary);

  return {
    summary:
      summary || (isArabic ? "لم يتم إنشاء ملخص." : "No summary generated."),
    characters: normalizeCharacters(parsed.characters),
  };
}

/* =========================
   ROUTES
   ========================= */

router.post("/upload", authMiddleware, handleBookUpload, async (req, res) => {
  try {
    await ensureTable();

    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({ message: "Invalid user session." });
    }

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded." });
    }

    const title = normalizeText(req.body.title);
    const author = normalizeText(req.body.author);
    const language = normalizeText(req.body.language);

    if (!title || !author || !language) {
      return res.status(400).json({ message: "Missing book details." });
    }

    const extractedText = normalizeText(await extractTextFromFile(req.file));

    if (!extractedText || extractedText.length < 20) {
      return res.status(400).json({
        message:
          "No readable text found. For PDFs, please use a text-based PDF. Scanned/image PDFs require OCR.",
      });
    }

    const saved = await pool.query(
      `
      INSERT INTO uploaded_books
      (user_id, title, author, language, original_filename, file_type, extracted_text)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
      RETURNING *
      `,
      [
        userId,
        title,
        author,
        language,
        req.file.originalname,
        req.file.mimetype || getFileExtension(req.file),
        extractedText,
      ]
    );

    return res.json({
      bookId: saved.rows[0].id,
      uploadedBook: saved.rows[0],
      extractedText,
    });
  } catch (error) {
    console.error("Upload route error:", error);
    return sendError(res, error, "Upload failed.");
  }
});

router.post("/analyze", authMiddleware, async (req, res) => {
  try {
    await ensureTable();

    const userId = getUserId(req);
    const { bookId } = req.body;

    if (!userId) {
      return res.status(401).json({ message: "Invalid user session." });
    }

    if (!isValidId(bookId)) {
      return res.status(400).json({ message: "Missing or invalid bookId." });
    }

    const bookResult = await pool.query(
      "SELECT * FROM uploaded_books WHERE id = $1 AND user_id = $2",
      [bookId, userId]
    );

    if (bookResult.rows.length === 0) {
      return res.status(404).json({
        message: "Uploaded book not found for this user.",
      });
    }

    const uploadedBook = bookResult.rows[0];
    const extractedText = normalizeText(uploadedBook.extracted_text);

    if (!extractedText || extractedText.length < 20) {
      return res.status(400).json({ message: "Text too short to analyze." });
    }

    const aiResult = await generateUploadedBookInsights({
      title: uploadedBook.title,
      author: uploadedBook.author,
      language: uploadedBook.language,
      text: extractedText,
    });

    const updated = await pool.query(
      `
      UPDATE uploaded_books
      SET summary = $1, characters = $2
      WHERE id = $3 AND user_id = $4
      RETURNING *
      `,
      [aiResult.summary, JSON.stringify(aiResult.characters), bookId, userId]
    );

    return res.json({
      bookId,
      summary: aiResult.summary,
      characters: aiResult.characters,
      uploadedBook: updated.rows[0],
    });
  } catch (error) {
    console.error("Analyze route error:", error);
    return sendError(res, error, "AI failed.");
  }
});

router.get("/uploaded-books", authMiddleware, async (req, res) => {
  try {
    await ensureTable();

    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({ message: "Invalid user session." });
    }

    const result = await pool.query(
      `
      SELECT
        id,
        title,
        author,
        language,
        original_filename,
        file_type,
        summary,
        characters,
        cover_url,
        created_at
      FROM uploaded_books
      WHERE user_id = $1
      ORDER BY created_at DESC, id DESC
      `,
      [userId]
    );

    return res.json({ books: result.rows });
  } catch (error) {
    console.error("Fetch uploaded books error:", error);
    return sendError(res, error, "Fetch uploaded books failed.");
  }
});

router.get("/uploaded-books/:id", authMiddleware, async (req, res) => {
  try {
    await ensureTable();

    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ message: "Invalid user session." });
    }

    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid uploaded book ID." });
    }

    const result = await pool.query(
      "SELECT * FROM uploaded_books WHERE id = $1 AND user_id = $2",
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Uploaded book not found." });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error("Fetch uploaded book error:", error);
    return sendError(res, error, "Fetch failed.");
  }
});

router.patch("/uploaded-books/:id/cover-url", authMiddleware, async (req, res) => {
  try {
    await ensureTable();

    const userId = getUserId(req);
    const { id } = req.params;
    const coverUrl = normalizeText(req.body.coverUrl);

    if (!userId) {
      return res.status(401).json({ message: "Invalid user session." });
    }

    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid uploaded book ID." });
    }

    if (!coverUrl) {
      return res.status(400).json({ message: "Cover URL is required." });
    }

    if (!isValidImageUrl(coverUrl)) {
      return res.status(400).json({
        message: "Please enter a valid image URL.",
      });
    }

    const current = await pool.query(
      "SELECT cover_url FROM uploaded_books WHERE id = $1 AND user_id = $2",
      [id, userId]
    );

    if (current.rows.length === 0) {
      return res.status(404).json({ message: "Uploaded book not found." });
    }

    const oldCoverUrl = current.rows[0].cover_url;

    const updated = await pool.query(
      `
      UPDATE uploaded_books
      SET cover_url = $1
      WHERE id = $2 AND user_id = $3
      RETURNING *
      `,
      [coverUrl, id, userId]
    );

    deleteLocalCoverIfExists(oldCoverUrl);

    return res.json({
      message: "Cover updated successfully.",
      uploadedBook: updated.rows[0],
      coverUrl: updated.rows[0].cover_url,
    });
  } catch (error) {
    console.error("Update cover URL error:", error);
    return sendError(res, error, "Failed to update cover.");
  }
});

router.post(
  "/uploaded-books/:id/cover-file",
  authMiddleware,
  handleCoverUpload,
  async (req, res) => {
    try {
      await ensureTable();

      const userId = getUserId(req);
      const { id } = req.params;

      if (!userId) {
        if (req.file) deleteLocalCoverIfExists(buildCoverUrl(req.file.filename));
        return res.status(401).json({ message: "Invalid user session." });
      }

      if (!isValidId(id)) {
        if (req.file) deleteLocalCoverIfExists(buildCoverUrl(req.file.filename));
        return res.status(400).json({ message: "Invalid uploaded book ID." });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No cover image uploaded." });
      }

      const current = await pool.query(
        "SELECT cover_url FROM uploaded_books WHERE id = $1 AND user_id = $2",
        [id, userId]
      );

      if (current.rows.length === 0) {
        deleteLocalCoverIfExists(buildCoverUrl(req.file.filename));
        return res.status(404).json({ message: "Uploaded book not found." });
      }

      const oldCoverUrl = current.rows[0].cover_url;
      const coverUrl = buildCoverUrl(req.file.filename);

      const updated = await pool.query(
        `
        UPDATE uploaded_books
        SET cover_url = $1
        WHERE id = $2 AND user_id = $3
        RETURNING *
        `,
        [coverUrl, id, userId]
      );

      deleteLocalCoverIfExists(oldCoverUrl);

      return res.json({
        message: "Cover uploaded successfully.",
        uploadedBook: updated.rows[0],
        coverUrl: updated.rows[0].cover_url,
      });
    } catch (error) {
      if (req.file) {
        deleteLocalCoverIfExists(buildCoverUrl(req.file.filename));
      }

      console.error("Upload cover file error:", error);
      return sendError(res, error, "Failed to upload cover.");
    }
  }
);

router.delete("/uploaded-books/:id", authMiddleware, async (req, res) => {
  try {
    await ensureTable();

    const userId = getUserId(req);
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ message: "Invalid user session." });
    }

    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid uploaded book ID." });
    }

    const deleted = await pool.query(
      `
      DELETE FROM uploaded_books
      WHERE id = $1 AND user_id = $2
      RETURNING id, cover_url
      `,
      [id, userId]
    );

    if (deleted.rows.length === 0) {
      return res.status(404).json({ message: "Uploaded book not found." });
    }

    deleteLocalCoverIfExists(deleted.rows[0].cover_url);

    return res.json({
      message: "Book deleted successfully.",
      deletedBookId: deleted.rows[0].id,
    });
  } catch (error) {
    console.error("Delete uploaded book error:", error);
    return sendError(res, error, "Delete failed.");
  }
});

module.exports = router;