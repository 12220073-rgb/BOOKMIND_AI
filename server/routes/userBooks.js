const express = require("express");
const router = express.Router();
const pool = require("../db");

/* =========================
   HELPERS
   ========================= */

function normalizeId(value) {
  const numberValue = Number(value);

  if (!value || Number.isNaN(numberValue)) {
    return null;
  }

  return numberValue;
}

function getUserAndBookIds(body) {
  const userId = normalizeId(body.user_id || body.userId);
  const bookId = normalizeId(body.book_id || body.bookId);

  return {
    userId,
    bookId,
  };
}

/* =========================
   CHECK SAVED STATUS
   GET /user-books/status/:userId/:bookId
   ========================= */

router.get("/status/:userId/:bookId", async (req, res) => {
  try {
    const userId = normalizeId(req.params.userId);
    const bookId = normalizeId(req.params.bookId);

    if (!userId || !bookId) {
      return res.status(400).json({
        message: "Invalid user ID or book ID.",
        saved: false,
      });
    }

    const result = await pool.query(
      `
      SELECT id
      FROM saved_books
      WHERE user_id = $1 AND book_id = $2
      LIMIT 1
      `,
      [userId, bookId]
    );

    return res.json({
      saved: result.rows.length > 0,
      savedId: result.rows[0]?.id || null,
    });
  } catch (error) {
    console.error("Check saved status error:", error.message);

    return res.status(500).json({
      message: "Failed to check saved status.",
      saved: false,
    });
  }
});

/* =========================
   SAVE BOOK
   POST /user-books/save
   Body:
   { user_id, book_id }
   or
   { userId, bookId }
   ========================= */

router.post("/save", async (req, res) => {
  try {
    const { userId, bookId } = getUserAndBookIds(req.body || {});

    if (!userId || !bookId) {
      return res.status(400).json({
        message: "user_id and book_id are required.",
        saved: false,
      });
    }

    const bookExists = await pool.query(
      `
      SELECT id
      FROM books
      WHERE id = $1
      LIMIT 1
      `,
      [bookId]
    );

    if (bookExists.rows.length === 0) {
      return res.status(404).json({
        message: "Book not found.",
        saved: false,
      });
    }

    const result = await pool.query(
      `
      INSERT INTO saved_books (user_id, book_id)
      VALUES ($1, $2)
      ON CONFLICT (user_id, book_id) DO NOTHING
      RETURNING *
      `,
      [userId, bookId]
    );

    if (result.rows.length === 0) {
      const existing = await pool.query(
        `
        SELECT id
        FROM saved_books
        WHERE user_id = $1 AND book_id = $2
        LIMIT 1
        `,
        [userId, bookId]
      );

      return res.json({
        message: "Book already saved.",
        saved: true,
        savedId: existing.rows[0]?.id || null,
      });
    }

    return res.status(201).json({
      message: "Book saved successfully.",
      saved: true,
      savedBook: result.rows[0],
    });
  } catch (error) {
    console.error("Error saving book:", error.message);

    return res.status(500).json({
      message: "Failed to save book.",
      error: error.message,
      saved: false,
    });
  }
});

/* =========================
   UNSAVE BOOK
   DELETE /user-books/save
   Body:
   { user_id, book_id }
   or
   { userId, bookId }
   ========================= */

router.delete("/save", async (req, res) => {
  try {
    const { userId, bookId } = getUserAndBookIds(req.body || {});

    if (!userId || !bookId) {
      return res.status(400).json({
        message: "user_id and book_id are required.",
        saved: false,
      });
    }

    const result = await pool.query(
      `
      DELETE FROM saved_books
      WHERE user_id = $1 AND book_id = $2
      RETURNING id
      `,
      [userId, bookId]
    );

    if (result.rows.length === 0) {
      return res.json({
        message: "Book was not saved.",
        saved: false,
      });
    }

    return res.json({
      message: "Book removed from your library.",
      saved: false,
      deletedSavedBookId: result.rows[0].id,
    });
  } catch (error) {
    console.error("Error unsaving book:", error.message);

    return res.status(500).json({
      message: "Failed to unsave book.",
      error: error.message,
      saved: true,
    });
  }
});

/* =========================
   GET SAVED BOOKS FOR USER
   GET /user-books/saved/:userId
   ========================= */

router.get("/saved/:userId", async (req, res) => {
  try {
    const userId = normalizeId(req.params.userId);

    if (!userId) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    const result = await pool.query(
      `
      SELECT
        saved_books.id AS saved_id,
        saved_books.user_id,
        saved_books.book_id,
        saved_books.saved_at,
        books.id,
        books.title,
        books.author,
        books.language,
        books.description,
        books.cover_url,
        books.genre,
        books.estimated_read_time
      FROM saved_books
      LEFT JOIN books ON saved_books.book_id = books.id
      WHERE saved_books.user_id = $1
      ORDER BY saved_books.saved_at DESC
      `,
      [userId]
    );

    return res.json(result.rows);
  } catch (error) {
    console.error("Error fetching saved books:", error.message);

    return res.status(500).json({
      message: "Failed to fetch saved books.",
      error: error.message,
    });
  }
});

module.exports = router;