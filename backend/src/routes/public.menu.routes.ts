import { Router } from 'express';
import { PublicMenuController } from '../controllers/public.menu.controller';

const router = Router();
const controller = new PublicMenuController();

router.get('/menu', controller.getPublicMenuTree);

export default router;
