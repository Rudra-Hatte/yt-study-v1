import React, { createContext, useContext, useState, useEffect } from 'react';
import { API_URL } from '../config/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    try {
      const savedUser = localStorage.getItem('user');
      if (savedUser) {
        const parsedUser = JSON.parse(savedUser);
        
        // If user data has a mock token or is corrupted, clear stale session
        if (!parsedUser.token || 
            parsedUser.token === 'undefined' || 
            parsedUser.token.startsWith('mock-jwt-token-') ||
            !parsedUser.name || 
            parsedUser.name === 'undefined') {
          console.warn('Clearing stale/mock user session');
          localStorage.removeItem('user');
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          setUser(null);
          setLoading(false);
          return;
        }

        setUser(parsedUser);
      }
    } catch (error) {
      console.error('Error loading saved user:', error);
      localStorage.clear();
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        const userData = {
          ...data.user,
          token: data.token,
          refreshToken: data.refreshToken
        };
        
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
        localStorage.setItem('token', data.token);
        if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken);
        return { success: true, user: userData };
      } else {
        return { success: false, error: data.message || data.error || 'Login failed' };
      }
    } catch (error) {
      console.error('Login error:', error);
      return { success: false, error: 'Connection error. Please check backend server status.' };
    }
  };

  const sendLoginOTP = async (email) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/send-login-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        return { success: true, message: data.message, devOtp: data.devOtp };
      } else {
        return { success: false, error: data.message || 'Failed to send OTP' };
      }
    } catch (error) {
      console.error('Send login OTP error:', error);
      return { success: false, error: 'Connection error. Please try again.' };
    }
  };

  const loginWithOTP = async (email, otp) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/login-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        const userData = {
          ...data.user,
          token: data.token,
          refreshToken: data.refreshToken
        };
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
        localStorage.setItem('token', data.token);
        if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken);
        return { success: true, user: userData };
      } else {
        return { success: false, error: data.message || 'Invalid or expired OTP' };
      }
    } catch (error) {
      console.error('Login with OTP error:', error);
      return { success: false, error: 'Failed to log in with OTP' };
    }
  };

  const register = async (name, email, password) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        const userData = {
          ...data.data.user,
          token: data.data.token,
          refreshToken: data.data.refreshToken
        };
        
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
        localStorage.setItem('token', data.data.token);
        if (data.data.refreshToken) localStorage.setItem('refreshToken', data.data.refreshToken);
        return { success: true, message: data.message, devOtp: data.devOtp };
      } else {
        return { success: false, error: data.message || 'Registration failed' };
      }
    } catch (error) {
      console.error('Registration error:', error);
      return { success: false, error: 'Connection error during registration' };
    }
  };

  const forgotPassword = async (email) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        return { success: true, message: data.message, devOtp: data.devOtp };
      } else {
        return { success: false, error: data.message || 'Failed to send reset code' };
      }
    } catch (error) {
      console.error('Forgot password error:', error);
      return { success: false, error: 'Connection error' };
    }
  };

  const verifyOTP = async (email, otp) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        return { success: true, message: data.message };
      } else {
        return { success: false, error: data.message || 'Invalid or expired OTP' };
      }
    } catch (error) {
      console.error('Verify OTP error:', error);
      return { success: false, error: 'Connection error' };
    }
  };

  const resetPassword = async (email, otp, newPassword) => {
    try {
      const response = await fetch(`${API_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, newPassword }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        return { success: true, message: data.message };
      } else {
        return { success: false, error: data.message || 'Failed to reset password' };
      }
    } catch (error) {
      console.error('Reset password error:', error);
      return { success: false, error: 'Connection error' };
    }
  };

  const verifyEmailOTP = async (otp) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/auth/verify-email`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ otp }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        if (user) {
          const updatedUser = { ...user, isEmailVerified: true };
          setUser(updatedUser);
          localStorage.setItem('user', JSON.stringify(updatedUser));
        }
        return { success: true, message: data.message };
      } else {
        return { success: false, error: data.message || 'Failed to verify email' };
      }
    } catch (error) {
      console.error('Verify email OTP error:', error);
      return { success: false, error: 'Connection error' };
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
  };

  // Merge partial updates into the current user (e.g. after saving onboarding/personalization)
  const updateUser = (updates) => {
    setUser((prev) => {
      if (!prev) return prev;
      const merged = { ...prev, ...updates };
      localStorage.setItem('user', JSON.stringify(merged));
      return merged;
    });
  };

  const value = {
    user,
    login,
    sendLoginOTP,
    loginWithOTP,
    register,
    forgotPassword,
    verifyOTP,
    resetPassword,
    verifyEmailOTP,
    logout,
    updateUser,
    loading,
    isAuthenticated: !!user
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};