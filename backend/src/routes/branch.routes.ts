import { Router } from 'express';
import { branchController } from '../controllers/branch.controller.js';

const router = Router();
router.get('/', (req, res, next) => branchController.getBranches(req, res, next));
export default router;
