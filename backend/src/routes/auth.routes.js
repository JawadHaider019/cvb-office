import { Router } from 'express';
import { login, loginVerifyCode, logout, me, forgotPassword, resetPassword, verifyPassword, changePassword, changeEmail, twoStepSetup, twoStepEnable, twoStepDisable, getUsers, addUser, removeUser, } from '../controllers/auth.controller.js';
import { checkAdminLockout, simpleLimiter } from '../middlewares/rateLimiter.middleware.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const router = Router();
router.post('/auth/login', checkAdminLockout, asyncHandler(login));
router.post('/auth/login/verify', checkAdminLockout, asyncHandler(loginVerifyCode));
router.post('/auth/logout', logout);
router.get('/auth/me', asyncHandler(me));
router.post('/auth/forgot-password', simpleLimiter(5, 60 * 60 * 1000), asyncHandler(forgotPassword));
router.post('/auth/reset-password', simpleLimiter(10, 60 * 60 * 1000), asyncHandler(resetPassword));
router.post('/auth/verify-password', requireAdmin, asyncHandler(verifyPassword));
router.post('/auth/change-password', requireAdmin, asyncHandler(changePassword));
router.post('/auth/change-email', requireAdmin, asyncHandler(changeEmail));
// Two-step login (authenticator app)
router.post('/auth/2fa/setup', requireAdmin, asyncHandler(twoStepSetup));
router.post('/auth/2fa/enable', requireAdmin, simpleLimiter(10, 15 * 60 * 1000), asyncHandler(twoStepEnable));
router.post('/auth/2fa/disable', requireAdmin, simpleLimiter(10, 15 * 60 * 1000), asyncHandler(twoStepDisable));
// Admin users
router.get('/admin/users', requireAdmin, asyncHandler(getUsers));
router.post('/admin/users', requireAdmin, asyncHandler(addUser));
router.delete('/admin/users/:id', requireAdmin, asyncHandler(removeUser));
export default router;
