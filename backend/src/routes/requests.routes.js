import { Router } from 'express';
import { createRequest, getRequests, updateRequest, deleteRequest, exportCsv } from '../controllers/requests.controller.js';
import { antiSpamCheck } from '../middlewares/antiSpam.middleware.js';
import { requestRateLimiter } from '../middlewares/rateLimiter.middleware.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const router = Router();
// Public sign-up form: spam checks first, then the hourly limit
router.post('/requests', antiSpamCheck, requestRateLimiter, asyncHandler(createRequest));
// Admin
router.get('/requests', requireAdmin, asyncHandler(getRequests));
router.get('/requests/export', requireAdmin, asyncHandler(exportCsv));
router.get('/requests/export/csv', requireAdmin, asyncHandler(exportCsv));
router.patch('/requests/:id', requireAdmin, asyncHandler(updateRequest));
router.delete('/requests/:id', requireAdmin, asyncHandler(deleteRequest));
export default router;
