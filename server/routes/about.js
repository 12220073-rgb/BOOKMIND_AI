const express = require("express");
const router = express.Router();
const pool = require("../db");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadDir = path.join(__dirname, "../uploads/home");

if (fs.existsSync(uploadDir) && !fs.lstatSync(uploadDir).isDirectory()) {
  fs.unlinkSync(uploadDir);
}

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(
      Math.random() * 1e9
    )}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

// ✅ ADD THIS (FIX)
const HERO_KEYS = ["home_hero", "about_hero", "books_hero", "chat_hero"];

const parseHeroContent = (value) => {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const buildContentValue = (body, files = {}, existingContent = "") => {
  const sectionKey = String(body.section_key || "").trim();
  const plainContent = body.content || "";

  // ✅ FIX: support ALL hero types
  if (!HERO_KEYS.includes(sectionKey)) {
    return plainContent;
  }

  const previous = parseHeroContent(existingContent);

  let hero_image_front_url =
    body.hero_image_front_url || previous.hero_image_front_url || "";
  let hero_image_back_url =
    body.hero_image_back_url || previous.hero_image_back_url || "";

  if (files.hero_image_front?.[0]) {
    hero_image_front_url = `http://localhost:5000/uploads/home/${files.hero_image_front[0].filename}`;
  }

  if (files.hero_image_back?.[0]) {
    hero_image_back_url = `http://localhost:5000/uploads/home/${files.hero_image_back[0].filename}`;
  }

  return JSON.stringify({
    raw_content: plainContent,
    hero_eyebrow: body.hero_eyebrow || previous.hero_eyebrow || "",
    hero_image_front_url,
    hero_image_back_url,
    hero_mark_text: body.hero_mark_text || previous.hero_mark_text || "BM",
  });
};

// GET all
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM about_sections ORDER BY id ASC"
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching about sections:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

// GET by key
router.get("/by-key/:key", async (req, res) => {
  try {
    const { key } = req.params;

    const result = await pool.query(
      `SELECT * FROM about_sections WHERE section_key = $1 AND is_active = true LIMIT 1`,
      [key]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Section not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching section by key:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

// ADD
router.post(
  "/",
  upload.fields([
    { name: "hero_image_front", maxCount: 1 },
    { name: "hero_image_back", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const body = req.body || {};
      const { section_key, title, subtitle, is_active } = body;

      const content = buildContentValue(body, req.files || {});

      const result = await pool.query(
        `INSERT INTO about_sections (section_key, title, subtitle, content, is_active)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [section_key, title, subtitle, content, is_active ?? true]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error("Error adding section:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);

// UPDATE
router.put(
  "/:id",
  upload.fields([
    { name: "hero_image_front", maxCount: 1 },
    { name: "hero_image_back", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body || {};

      const existing = await pool.query(
        "SELECT * FROM about_sections WHERE id = $1",
        [id]
      );

      if (existing.rows.length === 0) {
        return res.status(404).json({ error: "Section not found" });
      }

      const oldContent = parseHeroContent(existing.rows[0].content || "{}");

      const hero_image_front_url = req.files?.hero_image_front?.[0]
        ? `http://localhost:5000/uploads/home/${req.files.hero_image_front[0].filename}`
        : body.hero_image_front_url || oldContent.hero_image_front_url || "";

      const hero_image_back_url = req.files?.hero_image_back?.[0]
        ? `http://localhost:5000/uploads/home/${req.files.hero_image_back[0].filename}`
        : body.hero_image_back_url || oldContent.hero_image_back_url || "";

      // ✅ FIX HERE
      const newContent = HERO_KEYS.includes(body.section_key)
        ? JSON.stringify({
            raw_content: body.content || oldContent.raw_content || "",
            hero_eyebrow: body.hero_eyebrow || oldContent.hero_eyebrow || "",
            hero_image_front_url,
            hero_image_back_url,
            hero_mark_text:
              body.hero_mark_text || oldContent.hero_mark_text || "BM",
          })
        : body.content || "";

      const result = await pool.query(
        `UPDATE about_sections
         SET section_key = $1,
             title = $2,
             subtitle = $3,
             content = $4,
             is_active = $5
         WHERE id = $6
         RETURNING *`,
        [
          body.section_key,
          body.title,
          body.subtitle,
          newContent,
          body.is_active ?? true,
          id,
        ]
      );

      res.json(result.rows[0]);
    } catch (error) {
      console.error("Error updating section:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);

// DELETE
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "DELETE FROM about_sections WHERE id = $1 RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Section not found" });
    }

    res.json({ message: "Section deleted successfully" });
  } catch (error) {
    console.error("Error deleting section:", error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;