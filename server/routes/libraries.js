const express = require("express");
const router = express.Router();
const pool = require("../db");
const authMiddleware = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/requireAdmin");

// GET all libraries (public)
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM libraries ORDER BY id ASC"
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching libraries:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

// ADD library (admin only)
router.post("/", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { name, language, description } = req.body;

    const result = await pool.query(
      `
      INSERT INTO libraries (name, language, description)
      VALUES ($1, $2, $3)
      RETURNING *
      `,
      [name, language, description]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Error adding library:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// UPDATE library (admin only)
router.put("/:id", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, language, description } = req.body;

    const result = await pool.query(
      `
      UPDATE libraries
      SET name = $1,
          language = $2,
          description = $3
      WHERE id = $4
      RETURNING *
      `,
      [name, language, description, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Library not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating library:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// DELETE library (admin only)
router.delete("/:id", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "DELETE FROM libraries WHERE id = $1 RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Library not found" });
    }

    res.json({ message: "Library deleted successfully" });
  } catch (error) {
    console.error("Error deleting library:", error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;