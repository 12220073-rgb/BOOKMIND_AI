const express = require("express");
const router = express.Router();
const pool = require("../db");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// ==========================
// Upload setup
// ==========================
const uploadDir = path.join(__dirname, "../uploads/navbar");

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

// ==========================
// GET navbar branding
// ==========================
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM navbar_settings ORDER BY id DESC LIMIT 1"
    );

    if (result.rows.length === 0) {
      return res.json({
        brand_name: "BookMind AI",
        logo_type: "text",
        logo_text: "BM",
        logo_image_url: "",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching navbar settings:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

// ==========================
// UPDATE navbar branding
// ==========================
router.put("/", upload.single("logo"), async (req, res) => {
  try {
    const body = req.body || {};

    const brand_name = body.brand_name || "BookMind AI";
    const logo_type = body.logo_type || "text";
    const logo_text = body.logo_text || "BM";

    let logo_image_url = body.logo_image_url || "";

    if (logo_type === "image" && req.file) {
      logo_image_url = `http://localhost:5000/uploads/navbar/${req.file.filename}`;
    }

    const result = await pool.query(
      `
      INSERT INTO navbar_settings (brand_name, logo_type, logo_text, logo_image_url)
      VALUES ($1, $2, $3, $4)
      RETURNING *
      `,
      [brand_name, logo_type, logo_text, logo_image_url]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating navbar settings:", error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;