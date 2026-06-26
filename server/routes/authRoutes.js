const express = require("express");
const router = express.Router();

const {
  login,
  logout,
  register,
  verifyEmail,
  resendVerificationCode,
  forgotPassword,
  resetPassword,
  getMe,
} = require("../controllers/authController");

const {
  loginLimiter,
  registerLimiter,
  forgotPasswordLimiter,
} = require("../middleware/rateLimiter");

const authMiddleware = require("../middleware/authMiddleware");

router.post("/login", loginLimiter, login);
router.post("/logout", logout);

router.post("/register", registerLimiter, register);
router.post("/verify-email", verifyEmail);
router.post("/resend-verification", resendVerificationCode);

router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", resetPassword);

router.get("/me", authMiddleware, getMe);

module.exports = router;