const express = require("express");
const router = express.Router();
const pool = require("../db");
const authMiddleware = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/requireAdmin");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

/* =========================
   UPLOAD SETUP
   ========================= */

const uploadDir = path.join(__dirname, "../uploads/books");

if (fs.existsSync(uploadDir) && !fs.lstatSync(uploadDir).isDirectory()) {
  fs.unlinkSync(uploadDir);
}

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),

  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(
      Math.random() * 1e9
    )}${path.extname(file.originalname)}`;

    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

/* =========================
   PUBLIC ROUTES
   ========================= */

// SEARCH PLATFORM BOOKS ONLY
router.get("/search", async (req, res) => {
  try {
    const { q } = req.query;
    const searchValue = `%${q || ""}%`;

    const result = await pool.query(
      `
      SELECT
        id,
        title,
        author,
        language,
        description,
        cover_url,
        genre,
        estimated_read_time,
        is_featured,
        is_active,
        'book' AS source
      FROM books
      WHERE
        is_active = true
        AND (
          title ILIKE $1
          OR author ILIKE $1
          OR language ILIKE $1
          OR genre ILIKE $1
          OR description ILIKE $1
        )
      ORDER BY title ASC
      `,
      [searchValue]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Search error:", err.message);

    res.status(500).json({
      error: err.message,
    });
  }
});

// FEATURED PLATFORM BOOKS ONLY
router.get("/featured/list", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        *,
        'book' AS source
      FROM books
      WHERE is_featured = true AND is_active = true
      ORDER BY id ASC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("Featured books error:", error.message);

    res.status(500).json({
      error: error.message,
    });
  }
});

// BOOKS BY LIBRARY
router.get("/library/:libraryId", async (req, res) => {
  try {
    const { libraryId } = req.params;

    const result = await pool.query(
      `
      SELECT
        *,
        'book' AS source
      FROM books
      WHERE library_id = $1 AND is_active = true
      ORDER BY id ASC
      `,
      [libraryId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Library books error:", error.message);

    res.status(500).json({
      error: error.message,
    });
  }
});

// GET ALL PLATFORM BOOKS ONLY
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        title,
        author,
        language,
        description,
        cover_url,
        genre,
        estimated_read_time,
        is_featured,
        is_active,
        'book' AS source
      FROM books
      WHERE is_active = true
      ORDER BY title ASC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching books:", error.message);

    res.status(500).json({
      error: error.message,
    });
  }
});

// GET ONE PLATFORM BOOK
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (Number.isNaN(Number(id))) {
      return res.status(400).json({
        error: "Invalid ID",
      });
    }

    const result = await pool.query(
      `
      SELECT *
      FROM books
      WHERE id = $1 AND is_active = true
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Book not found",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching book:", error.message);

    res.status(500).json({
      error: error.message,
    });
  }
});

/* =========================
   ADMIN ROUTES
   ========================= */

router.post(
  "/",
  authMiddleware,
  requireAdmin,
  upload.single("cover"),
  async (req, res) => {
    try {
      const body = req.body || {};
      let cover_url = body.cover_url || "";

      if (req.file) {
        cover_url = `http://localhost:5000/uploads/books/${req.file.filename}`;
      }

      const result = await pool.query(
        `
        INSERT INTO books
        (
          title,
          author,
          language,
          description,
          cover_url,
          genre,
          estimated_read_time,
          is_featured,
          is_active
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING *
        `,
        [
          body.title,
          body.author,
          body.language,
          body.description,
          cover_url,
          body.genre,
          body.estimated_read_time,
          body.is_featured || false,
          body.is_active ?? true,
        ]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error("Error adding book:", error.message);

      res.status(500).json({
        error: error.message,
      });
    }
  }
);

module.exports = router;