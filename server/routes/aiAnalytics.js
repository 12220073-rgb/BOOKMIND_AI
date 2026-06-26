const express = require("express");
const router = express.Router();
const pool = require("../db");

router.get("/overview", async (req, res) => {
  try {
    const totalChatMessages = await pool.query(`
      SELECT COUNT(*)::int AS total
      FROM chat_messages
    `);

    const totalAiReplies = await pool.query(`
      SELECT COUNT(*)::int AS total
      FROM chat_messages
      WHERE role = 'assistant'
    `);

    const totalUserQuestions = await pool.query(`
      SELECT COUNT(*)::int AS total
      FROM chat_messages
      WHERE role = 'user'
    `);

    const totalGeneratedInsights = await pool.query(`
      SELECT COUNT(*)::int AS total
      FROM ai_results
    `);

    const activeAiUsers = await pool.query(`
      SELECT COUNT(DISTINCT user_id)::int AS total
      FROM chat_messages
    `);

    const mostChattedBook = await pool.query(`
      SELECT 
        books.id,
        books.title,
        books.author,
        COUNT(chat_messages.id)::int AS messages_count
      FROM chat_messages
      JOIN books ON books.id = chat_messages.book_id
      GROUP BY books.id, books.title, books.author
      ORDER BY messages_count DESC
      LIMIT 1
    `);

    const recentActivity = await pool.query(`
      SELECT
        chat_messages.id,
        chat_messages.role,
        chat_messages.message,
        chat_messages.created_at,
        books.title AS book_title,
        users.name AS user_name
      FROM chat_messages
      JOIN books ON books.id = chat_messages.book_id
      JOIN users ON users.id = chat_messages.user_id
      ORDER BY chat_messages.created_at DESC
      LIMIT 8
    `);

    res.json({
      totalChatMessages: totalChatMessages.rows[0].total,
      totalAiReplies: totalAiReplies.rows[0].total,
      totalUserQuestions: totalUserQuestions.rows[0].total,
      totalGeneratedInsights: totalGeneratedInsights.rows[0].total,
      activeAiUsers: activeAiUsers.rows[0].total,
      mostChattedBook: mostChattedBook.rows[0] || null,
      recentActivity: recentActivity.rows,
    });
  } catch (error) {
    console.error("AI analytics error:", error.message);
    res.status(500).json({ error: "Failed to load AI analytics" });
  }
});

module.exports = router;