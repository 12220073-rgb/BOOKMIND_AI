const express = require("express");
const router = express.Router();
const pool = require("../db");

// GET navbar settings
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM navbar_settings ORDER BY id DESC LIMIT 1"
    );
    res.json(result.rows[0] || {});
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// UPDATE logo
router.post("/", async (req, res) => {
  try {
    const { logo_url } = req.body;

    const result = await pool.query(
      `INSERT INTO navbar_settings (logo_url)
       VALUES ($1)
       RETURNING *`,
      [logo_url]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;