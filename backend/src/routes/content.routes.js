import { Router } from 'express';
import { getContent, getSettings, getPrices, updateContent, getVersions, restoreVersion } from '../controllers/content.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { largeJson } from '../middlewares/bodyParser.middleware.js';
const router = Router();
// Public data (private settings only when logged in)
router.get('/content', asyncHandler(getContent));
router.get('/settings', asyncHandler(getSettings));
router.get('/prices', asyncHandler(getPrices));
// Admin
router.put('/content', requireAdmin, largeJson, asyncHandler(updateContent));
router.get('/versions/:key', requireAdmin, asyncHandler(getVersions));
router.post('/versions/restore/:key', requireAdmin, asyncHandler(restoreVersion));
export default router;
