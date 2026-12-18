import express, { Router } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { trackEvent, listEvents, getFunnel } from '../controllers/event.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

// Endpoint público, chamado a partir dos sites dos clientes.
const publicCors = cors({ origin: '*', methods: ['POST', 'OPTIONS'], allowedHeaders: ['Content-Type', 'x-api-key'] });
router.options('/track', publicCors);
router.post(
  '/track',
  publicCors,
  rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }),
  express.text({ type: 'text/plain', limit: '32kb' }),
  trackEvent,
);

router.use(authenticate);
router.get('/', listEvents);
router.get('/funnel', getFunnel);

export default router;
