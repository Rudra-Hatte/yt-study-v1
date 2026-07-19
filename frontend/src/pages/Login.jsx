import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { Lock, ShieldCheck, Mail, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext_simple';

const Login = () => {
  // View mode: 'password' | 'otp_login' | 'forgot_password'
  const [viewMode, setViewMode] = useState('password');

  // Password Login state
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  
  // OTP Sign-In state
  const [otpLoginState, setOtpLoginState] = useState({ email: '', otp: '', codeSent: false });

  // Forgot Password state
  const [forgotState, setForgotState] = useState({ email: '', otp: '', newPassword: '', codeSent: false });
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const { login, sendLoginOTP, loginWithOTP, forgotPassword, resetPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      toast.error('Please fill in all fields');
      return;
    }
    setIsLoading(true);
    try {
      const result = await login(formData.email, formData.password);
      if (result.success) {
        toast.success('Welcome back!');
        const from = location.state?.from?.pathname || '/dashboard';
        navigate(from, { replace: true });
      } else {
        toast.error(result.error || 'Login failed');
      }
    } catch (error) {
      toast.error('Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // OTP Login: Step 1 - Send Code
  const handleSendLoginOTP = async (e) => {
    e.preventDefault();
    if (!otpLoginState.email) {
      toast.error('Please enter your email address');
      return;
    }
    setIsLoading(true);
    try {
      const res = await sendLoginOTP(otpLoginState.email);
      if (res.success) {
        toast.success('Sign-in OTP code sent to your email.');
        setOtpLoginState(prev => ({ ...prev, codeSent: true }));
      } else {
        toast.error(res.error || 'Failed to send OTP code');
      }
    } catch (err) {
      toast.error('Failed to send OTP code');
    } finally {
      setIsLoading(false);
    }
  };

  // OTP Login: Step 2 - Verify Code & Login
  const handleVerifyLoginOTP = async (e) => {
    e.preventDefault();
    if (!otpLoginState.otp) {
      toast.error('Please enter the 6-digit OTP code');
      return;
    }
    setIsLoading(true);
    try {
      const res = await loginWithOTP(otpLoginState.email, otpLoginState.otp);
      if (res.success) {
        toast.success('Logged in successfully!');
        const redirectTarget = location.state?.from?.pathname || '/dashboard';
        const needsOnboarding = !res.user?.onboarding?.completed && !res.user?.onboarding?.skipped;
        
        if (needsOnboarding) {
          navigate('/onboarding', { replace: true });
        } else {
          navigate(redirectTarget, { replace: true });
        }
      } else {
        toast.error(res.error || 'Invalid or expired OTP code');
      }
    } catch (err) {
      toast.error('OTP login failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Forgot Password: Step 1 - Send OTP
  const handleSendForgotOTP = async (e) => {
    e.preventDefault();
    if (!forgotState.email) {
      toast.error('Please enter your registered email');
      return;
    }
    setIsLoading(true);
    try {
      const res = await forgotPassword(forgotState.email);
      if (res.success) {
        toast.success('Password reset code sent to your email.');
        setForgotState(prev => ({ ...prev, codeSent: true }));
      } else {
        toast.error(res.error || 'Failed to request reset OTP');
      }
    } catch (err) {
      toast.error('Error requesting password reset');
    } finally {
      setIsLoading(false);
    }
  };

  // Forgot Password: Step 2 - Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!forgotState.otp || !forgotState.newPassword) {
      toast.error('Please enter OTP and your new password');
      return;
    }
    if (forgotState.newPassword.length < 6) {
      toast.error('Password must be at least 6 characters long');
      return;
    }
    setIsLoading(true);
    try {
      const res = await resetPassword(forgotState.email, forgotState.otp, forgotState.newPassword);
      if (res.success) {
        toast.success('Password reset successfully! Please sign in with your new password.');
        setViewMode('password');
        setFormData(prev => ({ ...prev, email: forgotState.email }));
      } else {
        toast.error(res.error || 'Failed to reset password');
      }
    } catch (err) {
      toast.error('Failed to reset password');
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-100 via-purple-50 to-pink-100 dark:from-dark-900 dark:via-dark-800 dark:to-dark-900 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <div className="bg-white dark:bg-dark-800 rounded-2xl shadow-xl overflow-hidden border border-transparent dark:border-dark-700">
          
          {/* Header */}
          <div className="p-8 text-center bg-gradient-to-r from-indigo-500 to-purple-600 dark:from-indigo-600 dark:to-purple-700">
            <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }}>
              <h1 className="text-3xl font-bold text-white mb-2">
                {viewMode === 'forgot_password' ? 'Reset Password' : 'Welcome Back!'}
              </h1>
              <p className="text-indigo-100 dark:text-indigo-200">
                {viewMode === 'forgot_password'
                  ? 'We will send a 6-digit OTP verification code to your email'
                  : 'Continue your learning journey'}
              </p>
            </motion.div>
          </div>

          {/* Navigation Tabs (Password vs OTP Login) */}
          {viewMode !== 'forgot_password' && (
            <div className="flex border-b border-gray-200 dark:border-dark-700 bg-gray-50 dark:bg-dark-900">
              <button
                type="button"
                onClick={() => setViewMode('password')}
                className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-colors border-b-2 ${
                  viewMode === 'password'
                    ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-dark-800'
                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
                }`}
              >
                <Lock className="w-4 h-4" />
                Password Sign In
              </button>
              <button
                type="button"
                onClick={() => setViewMode('otp_login')}
                className={`flex-1 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-colors border-b-2 ${
                  viewMode === 'otp_login'
                    ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-dark-800'
                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                Sign In with OTP
              </button>
            </div>
          )}

          {/* Form Content */}
          <div className="p-8">
            <AnimatePresence mode="wait">
              {/* MODE 1: Standard Password Login */}
              {viewMode === 'password' && (
                <motion.form
                  key="password_form"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  onSubmit={handlePasswordLogin}
                  className="space-y-5"
                >
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      className="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-dark-600 bg-white dark:bg-dark-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
                      placeholder="Enter your email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotState(prev => ({ ...prev, email: formData.email, codeSent: false }));
                          setViewMode('forgot_password');
                        }}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        className="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-dark-600 bg-white dark:bg-dark-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 pr-11"
                        placeholder="Enter your password"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3 rounded-lg font-semibold hover:from-indigo-700 hover:to-purple-700 transition-all hover:scale-[1.01]"
                  >
                    {isLoading ? 'Signing in...' : 'Sign In'}
                  </button>
                </motion.form>
              )}

              {/* MODE 2: Sign In with OTP */}
              {viewMode === 'otp_login' && (
                <motion.form
                  key="otp_form"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  onSubmit={otpLoginState.codeSent ? handleVerifyLoginOTP : handleSendLoginOTP}
                  className="space-y-5"
                >
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      disabled={otpLoginState.codeSent}
                      className="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-dark-600 bg-white dark:bg-dark-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
                      placeholder="Enter your email"
                      value={otpLoginState.email}
                      onChange={(e) => setOtpLoginState({ ...otpLoginState, email: e.target.value })}
                    />
                  </div>

                  {otpLoginState.codeSent && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        6-Digit OTP Code
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        required
                        className="w-full px-4 py-3 text-center tracking-widest text-xl font-bold rounded-lg border border-gray-300 dark:border-dark-600 bg-white dark:bg-dark-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
                        placeholder="_ _ _ _ _ _"
                        value={otpLoginState.otp}
                        onChange={(e) => setOtpLoginState({ ...otpLoginState, otp: e.target.value })}
                      />
                      <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-indigo-500" /> Check your email inbox for your 6-digit OTP code.
                      </p>
                    </motion.div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3 rounded-lg font-semibold hover:from-indigo-700 hover:to-purple-700 transition-all hover:scale-[1.01]"
                  >
                    {isLoading
                      ? 'Processing...'
                      : otpLoginState.codeSent
                      ? 'Verify OTP & Sign In'
                      : 'Send Sign-In Code'}
                  </button>

                  {otpLoginState.codeSent && (
                    <button
                      type="button"
                      onClick={() => setOtpLoginState(prev => ({ ...prev, codeSent: false, otp: '' }))}
                      className="w-full text-xs text-indigo-600 dark:text-indigo-400 hover:underline text-center"
                    >
                      Resend Code / Change Email
                    </button>
                  )}
                </motion.form>
              )}

              {/* MODE 3: Forgot Password */}
              {viewMode === 'forgot_password' && (
                <motion.form
                  key="forgot_form"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  onSubmit={forgotState.codeSent ? handleResetPassword : handleSendForgotOTP}
                  className="space-y-5"
                >
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Registered Email
                    </label>
                    <input
                      type="email"
                      required
                      disabled={forgotState.codeSent}
                      className="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-dark-600 bg-white dark:bg-dark-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
                      placeholder="Enter your email"
                      value={forgotState.email}
                      onChange={(e) => setForgotState({ ...forgotState, email: e.target.value })}
                    />
                  </div>

                  {forgotState.codeSent && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          6-Digit OTP Reset Code
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          required
                          className="w-full px-4 py-3 text-center tracking-widest text-xl font-bold rounded-lg border border-gray-300 dark:border-dark-600 bg-white dark:bg-dark-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
                          placeholder="_ _ _ _ _ _"
                          value={forgotState.otp}
                          onChange={(e) => setForgotState({ ...forgotState, otp: e.target.value })}
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          New Password
                        </label>
                        <div className="relative">
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            required
                            className="w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-dark-600 bg-white dark:bg-dark-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 pr-11"
                            placeholder="Enter new password (min 6 characters)"
                            value={forgotState.newPassword}
                            onChange={(e) => setForgotState({ ...forgotState, newPassword: e.target.value })}
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
                          >
                            {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-3 rounded-lg font-semibold hover:from-purple-700 hover:to-indigo-700 transition-all hover:scale-[1.01]"
                  >
                    {isLoading
                      ? 'Processing...'
                      : forgotState.codeSent
                      ? 'Reset Password'
                      : 'Send Reset Code'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('password')}
                    className="w-full text-sm text-gray-600 dark:text-gray-400 hover:underline flex items-center justify-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to Sign In
                  </button>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Footer Sign Up Link */}
            {viewMode !== 'forgot_password' && (
              <div className="mt-6 text-center">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Don't have an account?{' '}
                  <Link
                    to="/register"
                    className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Sign up here
                  </Link>
                </p>
              </div>
            )}
          </div>

        </div>
      </motion.div>
    </div>
  );
};

export default Login;