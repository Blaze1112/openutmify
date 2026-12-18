import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { creativeReport } from '../controllers/creative.controller';

const router = Router();
router.use(authenticate);
router.get('/', creativeReport);
export default router;
