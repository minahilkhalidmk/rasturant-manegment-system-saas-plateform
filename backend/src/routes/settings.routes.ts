import { Router } from 'express';
import { settingsController } from '../controllers/settings.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();

// Public store settings endpoints
router.get('/', settingsController.getPublicSettings);
router.get('/template', settingsController.getTemplateState);
router.post('/template/lock', settingsController.lockTemplate);

// Admin store settings endpoints
router.get('/admin', requireAdmin, settingsController.getAdminSettings);
router.put('/admin', requireAdmin, settingsController.updateAdminSettings);

export default router;
