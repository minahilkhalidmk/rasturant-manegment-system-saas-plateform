import { Router } from 'express';
import { CuisineController } from '../controllers/cuisine.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';

const router = Router();
const controller = new CuisineController();

router.get('/', controller.getAllCuisines);
router.get('/active', controller.getActiveCuisines);
router.post('/', requireAdmin, controller.createCuisine);
router.put('/:id', requireAdmin, controller.updateCuisine);
router.patch('/:id/toggle', requireAdmin, controller.toggleActive);
router.delete('/:id', requireAdmin, controller.deleteCuisine);

export default router;
