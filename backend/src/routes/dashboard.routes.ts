import { Router } from 'express';
import { getSummary, getProfitByHour, getFilters } from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);
router.get('/summary', getSummary);
router.get('/profit-by-hour', getProfitByHour);
router.get('/filters', getFilters);
export default router;
