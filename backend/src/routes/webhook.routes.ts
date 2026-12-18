import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { salesWebhook } from '../controllers/sale.controller';

const router = Router();
router.use(rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false }));
router.post('/sales/:apiKey', salesWebhook);
export default router;
