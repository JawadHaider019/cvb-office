import { Router } from 'express';
import { uploadMedia, serveMedia } from '../controllers/media.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { largeJson } from '../middlewares/bodyParser.middleware.js';
const router = Router();
router.post('/admin/media', requireAdmin, largeJson, asyncHandler(uploadMedia));
router.get('/media/:file', serveMedia);
export default router;
