const express = require("express");
const router = express.Router();
const pool = require("../db");
const authMiddleware = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/requireAdmin");

router.get("/", authMiddleware, requireAdmin, async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 8;
    const action = (req.query.action || "").trim();
    const search = (req.query.search || "").trim();

    const offset = (page - 1) * limit;
    const values = [];
    const conditions = [];

    if (action) {
      values.push(action);
      conditions.push(`a.action = $${values.length}`);
    }

    if (search) {
      values.push(`%${search}%`);
      const idx = values.length;
      conditions.push(`
        (
          CAST(a.user_id AS TEXT) ILIKE $${idx}
          OR COALESCE(u.name, '') ILIKE $${idx}
          OR COALESCE(u.email, '') ILIKE $${idx}
          OR COALESCE(a.details, '') ILIKE $${idx}
          OR COALESCE(a.ip_address, '') ILIKE $${idx}
        )
      `);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const logsQuery = `
      SELECT
        a.id,
        a.user_id,
        a.action,
        a.ip_address,
        a.details,
        a.created_at,
        u.id AS matched_user_id,
        u.name AS user_name,
        u.email AS user_email,
        u.role AS user_role
      FROM audit_logs a
      LEFT JOIN users u ON a.user_id = u.id
      ${whereClause}
      ORDER BY a.id DESC
      LIMIT $${values.length + 1}
      OFFSET $${values.length + 2}
    `;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM audit_logs a
      LEFT JOIN users u ON a.user_id = u.id
      ${whereClause}
    `;

    const [logsResult, countResult] = await Promise.all([
      pool.query(logsQuery, [...values, limit, offset]),
      pool.query(countQuery, values),
    ]);

    const total = countResult.rows[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.json({
      logs: logsResult.rows,
      total,
      page,
      limit,
      totalPages,
    });
  } catch (error) {
    console.error("Audit fetch error:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;