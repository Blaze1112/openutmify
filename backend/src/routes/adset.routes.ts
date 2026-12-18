import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { updateAdSetStatus, updateAdSetBudget, updateAdStatus } from '../controllers/adset.controller';

const router = Router();
router.use(authenticate);
router.patch('/adsets/:id/status', updateAdSetStatus);
router.patch('/adsets/:id/budget', updateAdSetBudget);
router.patch('/ads/:id/status', updateAdStatus);
export default router;
