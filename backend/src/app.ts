import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { prisma } from './utils/prisma';
import { errorHandler } from './middleware/error';
import { pixelScript } from './pixel/pixel';

import authRoutes from './routes/auth.routes';
import campaignRoutes from './routes/campaign.routes';
import dashboardRoutes from './routes/dashboard.routes';
import eventRoutes from './routes/event.routes';
import utmRoutes from './routes/utm.routes';
import reportRoutes from './routes/report.routes';
import saleRoutes from './routes/sale.routes';
import webhookRoutes from './routes/webhook.routes';
import metaRoutes from './routes/meta.routes';
import adsetRoutes from './routes/adset.routes';
import creativeRoutes from './routes/creative.routes';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'tiny' : 'dev'));

// Pixel e webhooks são públicos (chamados de outros domínios) e ficam antes do CORS restrito.
app.get(['/pixel.js', '/api/pixel.js'], (req, res) => {
  const base = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  res.type('application/javascript').set('Cache-Control', 'public, max-age=300').send(pixelScript(`${base}/api/events/track`));
});
app.use('/api/webhooks', express.json({ limit: '1mb' }), webhookRoutes);
app.use('/api/events', express.json({ limit: '32kb' }), eventRoutes);

const allowed = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map((s) => s.trim());
app.use(cors({ origin: allowed, credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get(['/health', '/api/health'], async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', db: 'ok', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'degraded', db: 'unavailable' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/utms', utmRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/sales', saleRoutes);
app.use('/api/meta', metaRoutes);
app.use('/api/creatives', creativeRoutes);
app.use('/api', adsetRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});
app.use(errorHandler);

export default app;
