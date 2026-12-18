import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { register, login, me, updateMe, rotateApiKey } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Muitas tentativas. Tente novamente em alguns minutos.' } });

router.post('/register', limiter, register);
router.post('/login', limiter, login);
router.get('/me', authenticate, me);
router.patch('/me', authenticate, updateMe);
router.post('/me/rotate-key', authenticate, rotateApiKey);

export default router;
