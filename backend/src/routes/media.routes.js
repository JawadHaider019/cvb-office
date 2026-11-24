import { Router } from 'express';
import { uploadMedia, serveMedia } from '../controllers/media.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const router = Router();
router.post('/admin/media', requireAdmin, asyncHandler(uploadMedia));
router.get('/media/:file', serveMedia);
export default router;
