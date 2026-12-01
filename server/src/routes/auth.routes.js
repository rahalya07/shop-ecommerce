import { Router } from 'express';
import {
  register,
  verifyOtp,
  resendOtp,
  login,
  verifyLoginOtp,
  resendLoginOtp,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  refreshSession,
  logout,
  getProfile,
  updateProfile,
  changePassword,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter, requireSameOrigin } from '../middleware/security.js';

const router = Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

const otpLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: 'Too many OTP requests. Please wait before trying again.',
});

// Registration + email verification
router.post('/register', otpLimiter, register);
router.post('/verify-otp', authLimiter, verifyOtp);
router.post('/resend-otp', otpLimiter, resendOtp);

// Login + 2-step OTP verification
router.post('/login', authLimiter, login);
router.post('/login/verify-otp', authLimiter, verifyLoginOtp);
router.post('/login/resend-otp', otpLimiter, resendLoginOtp);

// Password recovery
router.post('/forgot-password', otpLimiter, forgotPassword);
router.post('/verify-reset-otp', authLimiter, verifyResetOtp);
router.post('/reset-password', authLimiter, resetPassword);

// Session management (cookie-authenticated routes protected against CSRF)
router.post('/refresh', requireSameOrigin, refreshSession);
router.post('/logout', requireSameOrigin, logout);

// Authenticated customer/admin profile
router.get('/me', requireAuth, getProfile);
router.patch('/profile', requireAuth, updateProfile);
router.post('/change-password', requireAuth, changePassword);

export default router;
