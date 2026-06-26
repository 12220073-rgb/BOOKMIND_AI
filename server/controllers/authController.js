const { sendVerificationEmail } = require("../services/emailService");
const { createAuditLog } = require("../services/auditService");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../db");

const strongPassword =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&._-])[A-Za-z\d@$!%*?&._-]{8,}$/;

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const ipAddress = req.ip;
    const userAgent = req.get("user-agent");

    if (!email || !password) {
      await createAuditLog({
        action: "LOGIN_FAILED",
        ipAddress,
        userAgent,
        details: "Missing email or password",
      });

      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const result = await pool.query(
      `SELECT id, name, email, password_hash, role, is_email_verified, is_active
       FROM users
       WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      await createAuditLog({
        action: "LOGIN_FAILED",
        ipAddress,
        userAgent,
        details: `No user found for email: ${email}`,
      });

      return res.status(401).json({
        message: "Invalid credentials",
      });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      await createAuditLog({
        userId: user.id,
        action: "LOGIN_BLOCKED",
        ipAddress,
        userAgent,
        details: "Account inactive",
      });

      return res.status(403).json({
        message: "Account is inactive",
      });
    }

    if (!user.is_email_verified) {
      await createAuditLog({
        userId: user.id,
        action: "LOGIN_BLOCKED",
        ipAddress,
        userAgent,
        details: "Email not verified",
      });

      return res.status(403).json({
        message: "Email is not verified",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      await createAuditLog({
        userId: user.id,
        action: "LOGIN_FAILED",
        ipAddress,
        userAgent,
        details: "Wrong password",
      });

      return res.status(401).json({
        message: "Invalid credentials",
      });
    }

    const token = jwt.sign(
      {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      maxAge: 60 * 60 * 1000,
    });

    await createAuditLog({
      userId: user.id,
      action: "LOGIN_SUCCESS",
      ipAddress,
      userAgent,
      details: `Role: ${user.role}`,
    });

    return res.status(200).json({
      message: "Login successful",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      message: "Server error",
    });
  }
};

exports.logout = async (req, res) => {
  try {
    const ipAddress = req.ip;
    const userAgent = req.get("user-agent");

    await createAuditLog({
      userId: req.user?.userId,
      action: "LOGOUT",
      ipAddress,
      userAgent,
      details: "User logged out",
    });

    res.clearCookie("token", {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
    });

    return res.status(200).json({
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({
      message: "Server error",
    });
  }
};

exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const ipAddress = req.ip;
    const userAgent = req.get("user-agent");

    if (!name || !email || !password) {
      await createAuditLog({
        action: "REGISTER_FAILED",
        ipAddress,
        userAgent,
        details: "Missing name, email, or password",
      });

      return res.status(400).json({
        message: "Name, email, and password are required",
      });
    }

    if (!strongPassword.test(password)) {
      await createAuditLog({
        action: "REGISTER_FAILED",
        ipAddress,
        userAgent,
        details: `Weak password for email: ${email}`,
      });

      return res.status(400).json({
        message:
          "Password must be at least 8 characters and include uppercase, lowercase, number, and special character.",
      });
    }

    const existingUser = await pool.query(
      `SELECT id FROM users WHERE email = $1`,
      [email]
    );

    if (existingUser.rows.length > 0) {
      await createAuditLog({
        action: "REGISTER_FAILED",
        ipAddress,
        userAgent,
        details: `Email already exists: ${email}`,
      });

      return res.status(409).json({
        message: "Email already exists",
      });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

    const result = await pool.query(
      `INSERT INTO users
       (
         name,
         email,
         password_hash,
         role,
         is_email_verified,
         is_active,
         email_verification_code,
         email_verification_expires,
         created_at,
         updated_at
       )
       VALUES ($1, $2, $3, 'user', false, true, $4, NOW() + INTERVAL '10 minutes', NOW(), NOW())
       RETURNING id, name, email, role`,
      [name, email, password_hash, verificationCode]
    );

    await sendVerificationEmail(email, verificationCode);

    await createAuditLog({
      userId: result.rows[0].id,
      action: "REGISTER_SUCCESS",
      ipAddress,
      userAgent,
      details: `Registered email: ${email}`,
    });

    return res.status(201).json({
      message: "Registration successful. Please check your email for verification code.",
      user: result.rows[0],
    });
  } catch (error) {
    console.error("Register error:", error);
    return res.status(500).json({
      message: "Server error",
    });
  }
};

exports.verifyEmail = async (req, res) => {
  try {
    const { email, code } = req.body;
    const ipAddress = req.ip;
    const userAgent = req.get("user-agent");

    if (!email || !code) {
      await createAuditLog({
        action: "EMAIL_VERIFY_FAILED",
        ipAddress,
        userAgent,
        details: "Missing email or code",
      });

      return res.status(400).json({
        message: "Email and verification code are required",
      });
    }

    const result = await pool.query(
      `SELECT id, email_verification_code, email_verification_expires, is_email_verified
       FROM users
       WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      await createAuditLog({
        action: "EMAIL_VERIFY_FAILED",
        ipAddress,
        userAgent,
        details: `User not found for email: ${email}`,
      });

      return res.status(404).json({
        message: "User not found",
      });
    }

    const user = result.rows[0];

    if (user.is_email_verified) {
      await createAuditLog({
        userId: user.id,
        action: "EMAIL_VERIFY_SKIPPED",
        ipAddress,
        userAgent,
        details: "Already verified",
      });

      return res.status(400).json({
        message: "Email is already verified",
      });
    }

    if (user.email_verification_code !== code) {
      await createAuditLog({
        userId: user.id,
        action: "EMAIL_VERIFY_FAILED",
        ipAddress,
        userAgent,
        details: "Invalid verification code",
      });

      return res.status(400).json({
        message: "Invalid verification code",
      });
    }

    const now = new Date();
    const expiresAt = new Date(user.email_verification_expires);

    if (now > expiresAt) {
      await createAuditLog({
        userId: user.id,
        action: "EMAIL_VERIFY_FAILED",
        ipAddress,
        userAgent,
        details: "Verification code expired",
      });

      return res.status(400).json({
        message: "Verification code has expired",
      });
    }

    await pool.query(
      `UPDATE users
       SET is_email_verified = true,
           email_verification_code = NULL,
           email_verification_expires = NULL,
           updated_at = NOW()
       WHERE email = $1`,
      [email]
    );

    await createAuditLog({
      userId: user.id,
      action: "EMAIL_VERIFIED",
      ipAddress,
      userAgent,
      details: `Verified email: ${email}`,
    });

    return res.status(200).json({
      message: "Email verified successfully",
    });
  } catch (error) {
    console.error("Verify email error:", error);
    return res.status(500).json({
      message: "Server error",
    });
  }
};

exports.resendVerificationCode = async (req, res) => {
  try {
    const { email } = req.body;
    const ipAddress = req.ip;
    const userAgent = req.get("user-agent");

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const result = await pool.query(
      `SELECT id, is_email_verified FROM users WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const user = result.rows[0];

    if (user.is_email_verified) {
      return res.status(400).json({
        message: "Email is already verified",
      });
    }

    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

    await pool.query(
      `UPDATE users
       SET email_verification_code = $1,
           email_verification_expires = NOW() + INTERVAL '10 minutes',
           updated_at = NOW()
       WHERE email = $2`,
      [verificationCode, email]
    );

    await sendVerificationEmail(email, verificationCode);

    await createAuditLog({
      userId: user.id,
      action: "EMAIL_VERIFICATION_RESENT",
      ipAddress,
      userAgent,
      details: `Verification resent to: ${email}`,
    });

    return res.status(200).json({
      message: "Verification code sent successfully",
    });
  } catch (error) {
    console.error("Resend verification error:", error);
    return res.status(500).json({
      message: "Server error",
    });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const ipAddress = req.ip;
    const userAgent = req.get("user-agent");

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const result = await pool.query(
      `SELECT id, is_email_verified FROM users WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const user = result.rows[0];

    if (!user.is_email_verified) {
      return res.status(403).json({
        message: "Email not verified",
      });
    }

    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();

    await pool.query(
      `UPDATE users
       SET password_reset_code = $1,
           password_reset_expires = NOW() + INTERVAL '10 minutes',
           updated_at = NOW()
       WHERE email = $2`,
      [resetCode, email]
    );

    await sendVerificationEmail(email, resetCode);

    await createAuditLog({
      userId: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      ipAddress,
      userAgent,
      details: `Reset requested for: ${email}`,
    });

    return res.status(200).json({
      message: "Password reset code sent to your email",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return res.status(500).json({
      message: "Server error",
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    const ipAddress = req.ip;
    const userAgent = req.get("user-agent");

    if (!email || !code || !newPassword) {
      return res.status(400).json({
        message: "Email, code, and new password are required",
      });
    }

    if (!strongPassword.test(newPassword)) {
      return res.status(400).json({
        message:
          "Password must be at least 8 characters and include uppercase, lowercase, number, and special character.",
      });
    }

    const result = await pool.query(
      `SELECT id, password_reset_code, password_reset_expires
       FROM users
       WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const user = result.rows[0];

    if (user.password_reset_code !== code) {
      await createAuditLog({
        userId: user.id,
        action: "PASSWORD_RESET_FAILED",
        ipAddress,
        userAgent,
        details: "Invalid reset code",
      });

      return res.status(400).json({
        message: "Invalid reset code",
      });
    }

    const now = new Date();
    const expiresAt = new Date(user.password_reset_expires);

    if (now > expiresAt) {
      await createAuditLog({
        userId: user.id,
        action: "PASSWORD_RESET_FAILED",
        ipAddress,
        userAgent,
        details: "Reset code expired",
      });

      return res.status(400).json({
        message: "Reset code expired",
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await pool.query(
      `UPDATE users
       SET password_hash = $1,
           password_reset_code = NULL,
           password_reset_expires = NULL,
           updated_at = NOW()
       WHERE email = $2`,
      [hashedPassword, email]
    );

    await createAuditLog({
      userId: user.id,
      action: "PASSWORD_RESET_SUCCESS",
      ipAddress,
      userAgent,
      details: `Password reset for: ${email}`,
    });

    return res.status(200).json({
      message: "Password reset successful",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return res.status(500).json({
      message: "Server error",
    });
  }
};

exports.getMe = async (req, res) => {
  try {
    return res.status(200).json({
      user: {
        userId: req.user.userId,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
      },
    });
  } catch (error) {
    console.error("Get me error:", error);
    return res.status(500).json({
      message: "Server error",
    });
  }
};