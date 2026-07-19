const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { validationResult } = require('express-validator');
const { sendOTPEmail } = require('../utils/emailService');

// Helper to generate access token (short lived: e.g., 1d or 1h)
const generateAccessToken = (user) => {
  return jwt.sign(
    { userId: user._id, role: user.role, email: user.email },
    process.env.JWT_SECRET || 'fallback-secret-key',
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRES || '1d' }
  );
};

// Helper to generate refresh token (long lived: e.g., 7d or 30d)
const generateRefreshToken = (user) => {
  return jwt.sign(
    { userId: user._id, type: 'refresh' },
    process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET || 'fallback-secret-key',
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES || '7d' }
  );
};

// Helper to generate 6-digit numeric OTP
const generateNumericOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Register a new user
exports.register = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const { name, email, password } = req.body;

  try {
    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'User already exists',
        message: 'Email is already registered'
      });
    }

    // Generate email verification OTP
    const otp = generateNumericOTP();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

    const user = new User({
      name,
      email: email.toLowerCase(),
      password,
      emailVerificationOTP: otp,
      emailVerificationExpires: otpExpires,
      isEmailVerified: false
    });

    await user.save();

    // Send welcome / verification OTP email
    sendOTPEmail({
      email: user.email,
      otp,
      subject: 'Welcome to YT Study - Verify Your Email',
      title: 'Email Verification',
      message: 'Thank you for signing up! Your email verification code is:'
    }).catch(err => console.error('Failed to dispatch registration OTP email:', err));

    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    user.refreshTokens.push({ token: refreshToken });
    await user.save();

    res.status(201).json({
      success: true,
      message: 'User registered successfully. Verification OTP sent to email.',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
          onboarding: user.onboarding
        },
        token,
        refreshToken
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        message: Object.values(error.errors)[0].message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Registration failed',
      message: 'Something went wrong during registration'
    });
  }
};

// Login user
exports.login = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication failed',
        message: 'Invalid email or password'
      });
    }

    const isPasswordValid = await user.matchPassword(password);
    
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'Authentication failed',
        message: 'Invalid email or password'
      });
    }

    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Keep active session limit (max 5 active refresh tokens per user)
    if (user.refreshTokens.length >= 5) {
      user.refreshTokens.shift();
    }
    user.refreshTokens.push({ token: refreshToken });
    await user.save();

    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        enrolledCourses: user.enrolledCourses,
        preferences: user.preferences,
        profileType: user.profileType,
        onboarding: user.onboarding
      },
      token,
      refreshToken
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'Login failed',
      message: 'Something went wrong during login'
    });
  }
};

// Refresh Access Token
exports.refreshToken = async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ success: false, message: 'Refresh token is required' });
  }

  try {
    const secret = process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET || 'fallback-secret-key';
    const decoded = jwt.verify(refreshToken, secret);

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid session' });
    }

    // Check if refresh token exists in user's active session list
    const hasToken = user.refreshTokens.some(rt => rt.token === refreshToken);
    if (!hasToken) {
      return res.status(401).json({ success: false, message: 'Refresh token revoked or invalid' });
    }

    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);

    // Rotate refresh token
    user.refreshTokens = user.refreshTokens.filter(rt => rt.token !== refreshToken);
    user.refreshTokens.push({ token: newRefreshToken });
    await user.save();

    res.json({
      success: true,
      token: newAccessToken,
      refreshToken: newRefreshToken
    });
  } catch (error) {
    console.error('Refresh token error:', error.message);
    return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
  }
};

// Logout / End Session
exports.logout = async (req, res) => {
  const { refreshToken } = req.body;

  try {
    if (req.user && req.user.id) {
      const user = await User.findById(req.user.id);
      if (user) {
        if (refreshToken) {
          user.refreshTokens = user.refreshTokens.filter(rt => rt.token !== refreshToken);
        } else {
          user.refreshTokens = []; // Revoke all sessions if token not specified
        }
        await user.save();
      }
    }
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ success: false, message: 'Logout failed' });
  }
};

// Request Forgot Password OTP
exports.forgotPassword = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const { email } = req.body;

  try {
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      // Security best practice: Do not reveal if email exists
      return res.json({
        success: true,
        message: 'If an account exists with this email, an OTP code has been sent.'
      });
    }

    const otp = generateNumericOTP();
    user.resetPasswordOTP = otp;
    user.resetPasswordExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    await user.save();

    const emailResult = await sendOTPEmail({
      email: user.email,
      otp,
      subject: 'Password Reset OTP - YT Study',
      title: 'Reset Your Password',
      message: 'You requested a password reset. Enter the OTP code below to proceed:'
    });

    res.json({
      success: true,
      message: 'If an account exists with this email, an OTP code has been sent.'
    });

  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Error processing request' });
  }
};

// Verify OTP for Password Reset
exports.verifyOTP = async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ success: false, message: 'Email and OTP are required' });
  }

  try {
    const user = await User.findOne({
      email: email.toLowerCase(),
      resetPasswordOTP: otp,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }

    res.json({
      success: true,
      message: 'OTP verified successfully. You may now reset your password.'
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Reset Password using OTP
exports.resetPassword = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const { email, otp, newPassword } = req.body;

  try {
    const user = await User.findOne({
      email: email.toLowerCase(),
      resetPasswordOTP: otp,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP code' });
    }

    // Set new password (pre-save hook will handle hashing)
    user.password = newPassword;
    user.resetPasswordOTP = undefined;
    user.resetPasswordExpires = undefined;
    user.refreshTokens = []; // Clear old active sessions for security

    await user.save();

    res.json({
      success: true,
      message: 'Password reset successfully. Please log in with your new password.'
    });

  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ success: false, message: 'Failed to reset password' });
  }
};

// Send Email Verification OTP
exports.sendVerificationOTP = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ success: false, message: 'Email is already verified' });
    }

    const otp = generateNumericOTP();
    user.emailVerificationOTP = otp;
    user.emailVerificationExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

    await user.save();

    const emailResult = await sendOTPEmail({
      email: user.email,
      otp,
      subject: 'Verify Email - YT Study',
      title: 'Email Verification Code',
      message: 'Use the following code to verify your email address:'
    });

    res.json({
      success: true,
      message: 'Verification OTP sent to your email.',
      ...(process.env.NODE_ENV === 'development' && emailResult.devOtp && { devOtp: emailResult.devOtp })
    });
  } catch (error) {
    console.error('Send verification OTP error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Verify Email OTP
exports.verifyEmailOTP = async (req, res) => {
  const { otp } = req.body;

  if (!otp) {
    return res.status(400).json({ success: false, message: 'OTP is required' });
  }

  try {
    const user = await User.findOne({
      _id: req.user.id,
      emailVerificationOTP: otp,
      emailVerificationExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP code' });
    }

    user.isEmailVerified = true;
    user.emailVerificationOTP = undefined;
    user.emailVerificationExpires = undefined;

    await user.save();

    res.json({
      success: true,
      message: 'Email address verified successfully!'
    });
  } catch (error) {
    console.error('Verify email OTP error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Send OTP for passwordless login
exports.sendLoginOTP = async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ success: false, message: 'Email is required' });
  }

  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No account found with this email' });
    }

    const otp = generateNumericOTP();
    user.loginOTP = otp;
    user.loginOTPExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

    await user.save();

    const emailResult = await sendOTPEmail({
      email: user.email,
      otp,
      subject: 'Your Sign-In OTP Code - YT Study',
      title: 'Sign In OTP',
      message: 'Your One-Time Password for logging into YT Study is:'
    });

    if (!emailResult.success && !emailResult.devMode) {
      return res.status(500).json({
        success: false,
        message: `Email delivery failed: ${emailResult.error || 'SMTP Connection Timeout'}`
      });
    }

    res.json({
      success: true,
      message: 'Sign-in OTP code sent to your email.'
    });
  } catch (error) {
    console.error('Send login OTP error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Login using OTP (Passwordless sign in)
exports.loginWithOTP = async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ success: false, message: 'Email and OTP are required' });
  }

  try {
    const user = await User.findOne({
      email: email.toLowerCase(),
      loginOTP: otp,
      loginOTPExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP code' });
    }

    user.loginOTP = undefined;
    user.loginOTPExpires = undefined;

    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    if (user.refreshTokens.length >= 5) {
      user.refreshTokens.shift();
    }
    user.refreshTokens.push({ token: refreshToken });
    await user.save();

    res.json({
      success: true,
      message: 'Logged in successfully via OTP',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        enrolledCourses: user.enrolledCourses,
        preferences: user.preferences
      },
      token,
      refreshToken
    });
  } catch (error) {
    console.error('Login with OTP error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Get Current User Profile
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({
      success: true,
      user
    });
  } catch (err) {
    console.error('GetMe error:', err.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
// Update profile (placeholder - not yet implemented)
exports.updateProfile = async (req, res) => {
  res.json({ message: 'Update profile - Coming soon' });
};

// Change password (placeholder - not yet implemented)
exports.changePassword = async (req, res) => {
  res.json({ message: 'Change password - Coming soon' });
};

module.exports = {
  register: exports.register,
  login: exports.login,
  refreshToken: exports.refreshToken,
  logout: exports.logout,
  forgotPassword: exports.forgotPassword,
  verifyOTP: exports.verifyOTP,
  resetPassword: exports.resetPassword,
  sendVerificationOTP: exports.sendVerificationOTP,
  verifyEmailOTP: exports.verifyEmailOTP,
  sendLoginOTP: exports.sendLoginOTP,
  loginWithOTP: exports.loginWithOTP,
  getMe: exports.getMe
};