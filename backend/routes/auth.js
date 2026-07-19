const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const rateLimit = require('express-rate-limit');
const { 
  register, 
  login, 
  refreshToken,
  logout,
  forgotPassword, 
  verifyOTP, 
  resetPassword,
  sendVerificationOTP,
  verifyEmailOTP,
  sendLoginOTP,
  loginWithOTP,
  getMe 
} = require('../controllers/authController');
const auth = require('../middleware/auth');

// Strict rate limiter for sensitive authentication endpoints (prevents brute-force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Max 10 requests per IP per 15 minutes
  message: {
    success: false,
    message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Max 5 OTP requests per IP per 15 minutes
  message: {
    success: false,
    message: 'Too many OTP requests. Please wait 15 minutes before requesting again.'
  }
});

// Register user
router.post('/register', [
  check('name', 'Name is required').not().isEmpty(),
  check('email', 'Please include a valid email').isEmail(),
  check('password', 'Password must be at least 6 characters long').isLength({ min: 6 })
], register);

// Login user (Password-based)
router.post('/login', authLimiter, [
  check('email', 'Please include a valid email').isEmail(),
  check('password', 'Password is required').exists()
], login);

// Send OTP for passwordless login
router.post('/send-login-otp', otpLimiter, [
  check('email', 'Please include a valid email').isEmail()
], sendLoginOTP);

// Login using OTP (Passwordless sign in)
router.post('/login-otp', authLimiter, [
  check('email', 'Please include a valid email').isEmail(),
  check('otp', '6-digit OTP is required').isLength({ min: 6, max: 6 })
], loginWithOTP);

// Refresh Access Token
router.post('/refresh-token', refreshToken);

// Logout user
router.post('/logout', auth, logout);

// Request Forgot Password OTP
router.post('/forgot-password', otpLimiter, [
  check('email', 'Please include a valid email').isEmail()
], forgotPassword);

// Verify OTP for Password Reset
router.post('/verify-otp', authLimiter, [
  check('email', 'Please include a valid email').isEmail(),
  check('otp', '6-digit OTP is required').isLength({ min: 6, max: 6 })
], verifyOTP);

// Reset Password using OTP
router.post('/reset-password', authLimiter, [
  check('email', 'Please include a valid email').isEmail(),
  check('otp', '6-digit OTP is required').isLength({ min: 6, max: 6 }),
  check('newPassword', 'New password must be at least 6 characters long').isLength({ min: 6 })
], resetPassword);

// Send Email Verification OTP
router.post('/send-verification-otp', auth, otpLimiter, sendVerificationOTP);

// Verify Email OTP
router.post('/verify-email', auth, [
  check('otp', '6-digit OTP is required').isLength({ min: 6, max: 6 })
], verifyEmailOTP);

// Get current authenticated user
router.get('/me', auth, getMe);

module.exports = router;