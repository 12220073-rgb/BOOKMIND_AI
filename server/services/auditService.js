const pool = require("../db");

exports.createAuditLog = async ({
  userId = null,
  action,
  ipAddress = null,
  userAgent = null,
  details = null,
}) => {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, ip_address, user_agent, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, action, ipAddress, userAgent, details]
    );
  } catch (error) {
    console.error("Audit log error:", error);
  }
};