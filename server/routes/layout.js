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

const uploadDir = path.join(__dirname, "../uploads/navbar");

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
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

/* =========================
   NAVBAR SETTINGS
   ========================= */

// GET navbar branding/settings (public)
router.get("/navbar-settings", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT brand_name, logo_type, logo_text, logo_image_url
      FROM navbar_settings
      ORDER BY id ASC
      LIMIT 1
    `);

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

// UPDATE navbar branding/settings (admin only)
router.put(
  "/navbar-settings",
  authMiddleware,
  requireAdmin,
  upload.single("logo"),
  async (req, res) => {
    try {
      const body = req.body || {};

      const brand_name = body.brand_name || "BookMind AI";
      const logo_type = body.logo_type || "text";
      const logo_text = body.logo_text || "BM";

      let logo_image_url = body.logo_image_url || "";

      if (logo_type === "image" && req.file) {
        logo_image_url = `http://localhost:5000/uploads/navbar/${req.file.filename}`;
      }

      const existing = await pool.query(`
        SELECT id FROM navbar_settings
        ORDER BY id ASC
        LIMIT 1
      `);

      let result;

      if (existing.rows.length === 0) {
        result = await pool.query(
          `
          INSERT INTO navbar_settings
            (brand_name, logo_type, logo_text, logo_image_url)
          VALUES ($1, $2, $3, $4)
          RETURNING *
          `,
          [brand_name, logo_type, logo_text, logo_image_url]
        );
      } else {
        const settingsId = existing.rows[0].id;

        result = await pool.query(
          `
          UPDATE navbar_settings
          SET brand_name = $1,
              logo_type = $2,
              logo_text = $3,
              logo_image_url = $4
          WHERE id = $5
          RETURNING *
          `,
          [brand_name, logo_type, logo_text, logo_image_url, settingsId]
        );
      }

      res.json(result.rows[0]);
    } catch (error) {
      console.error("Error updating navbar settings:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);

/* =========================
   NAVBAR ITEMS
   ========================= */

// GET navbar items (public)
router.get("/navbar", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM navbar_items ORDER BY order_index ASC, id ASC"
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching navbar items:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

// ADD navbar item (admin only)
router.post("/navbar", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { label, path, item_type, icon, order_index, is_active } = req.body;

    const result = await pool.query(
      `
      INSERT INTO navbar_items (label, path, item_type, icon, order_index, is_active)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
      `,
      [
        label,
        path,
        item_type || "link",
        icon || null,
        order_index ?? 0,
        is_active ?? true,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Error adding navbar item:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// UPDATE navbar item (admin only)
router.put("/navbar/:id", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { label, path, item_type, icon, order_index, is_active } = req.body;

    const result = await pool.query(
      `
      UPDATE navbar_items
      SET label = $1,
          path = $2,
          item_type = $3,
          icon = $4,
          order_index = $5,
          is_active = $6
      WHERE id = $7
      RETURNING *
      `,
      [label, path, item_type, icon, order_index, is_active, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Navbar item not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating navbar item:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// DELETE navbar item (admin only)
router.delete("/navbar/:id", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "DELETE FROM navbar_items WHERE id = $1 RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Navbar item not found" });
    }

    res.json({ message: "Navbar item deleted successfully" });
  } catch (error) {
    console.error("Error deleting navbar item:", error.message);
    res.status(500).json({ error: error.message });
  }
});

/* =========================
   FOOTER
   ========================= */

// GET footer items (public)
router.get("/footer", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM footer_items ORDER BY order_index ASC, id ASC"
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching footer items:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

// ADD footer item (admin only)
router.post("/footer", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { section_name, label, value, path, order_index, is_active } = req.body;

    const result = await pool.query(
      `
      INSERT INTO footer_items (section_name, label, value, path, order_index, is_active)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
      `,
      [
        section_name,
        label,
        value || null,
        path || null,
        order_index ?? 0,
        is_active ?? true,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Error adding footer item:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// UPDATE footer item (admin only)
router.put("/footer/:id", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { section_name, label, value, path, order_index, is_active } = req.body;

    const result = await pool.query(
      `
      UPDATE footer_items
      SET section_name = $1,
          label = $2,
          value = $3,
          path = $4,
          order_index = $5,
          is_active = $6
      WHERE id = $7
      RETURNING *
      `,
      [section_name, label, value, path, order_index, is_active, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Footer item not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating footer item:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// DELETE footer item (admin only)
router.delete("/footer/:id", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "DELETE FROM footer_items WHERE id = $1 RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Footer item not found" });
    }

    res.json({ message: "Footer item deleted successfully" });
  } catch (error) {
    console.error("Error deleting footer item:", error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;