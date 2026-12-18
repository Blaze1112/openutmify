import { randomUUID } from 'crypto';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { h, parse, userId } from '../lib/http';
import { userByApiKey } from '../lib/ingest';
import { getPeriod } from '../lib/period';

const EVENTS = ['PageView', 'ViewContent', 'Lead', 'AddToCart', 'InitiateCheckout', 'AddPaymentInfo', 'Purchase', 'Custom'] as const;

const trackSchema = z.object({
  key: z.string().min(10),
  eventName: z.string().min(1).max(50),
  eventId: z.string().max(100).optional(),
  platform: z.string().max(20).default('WEB'),
  pixelId: z.string().max(100).default('openutm'),
  source: z.enum(['CLIENT', 'S2S']).default('CLIENT'),
  visitorId: z.string().max(100).optional(),
  url: z.string().max(2000).optional(),
  referrer: z.string().max(2000).optional(),
  utm: z.record(z.string().max(300)).optional(),
  clickId: z.string().max(500).optional(),
  data: z.record(z.any()).optional(),
});

/**
 * Recebe eventos do pixel (navegador) ou server-to-server.
 * Autenticação por chave pública do utilizador (`key` no corpo, `?k=` ou header `x-api-key`).
 * Aceita `text/plain` para funcionar com navigator.sendBeacon sem preflight CORS.
 */
export const trackEvent = h(async (req, res) => {
  let body: any = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  body = { ...body, key: body?.key ?? req.query.k ?? req.header('x-api-key') };
  const e = parse(trackSchema, body);
  const { id: uid } = await userByApiKey(e.key);

  const eventId = e.eventId || randomUUID();
  const clickId = e.clickId || e.utm?.fbclid || e.utm?.gclid || e.utm?.ttclid;
  const name = (EVENTS as readonly string[]).includes(e.eventName) ? e.eventName : e.eventName.slice(0, 50);

  const result = await prisma.pixelEvent.createMany({
    data: [{
      userId: uid, eventName: name, platform: e.platform.toUpperCase(), pixelId: e.pixelId, eventId,
      source: e.source, status: 'SAVED', hasAdClick: Boolean(clickId), clickId,
      data: {
        visitorId: e.visitorId, url: e.url, referrer: e.referrer, utm: e.utm ?? {}, ...(e.data ?? {}),
        ua: req.header('user-agent')?.slice(0, 300),
        ip: (req.header('x-forwarded-for') ?? req.ip ?? '').split(',')[0].trim(),
      },
    }],
    skipDuplicates: true,
  });

  res.status(result.count ? 201 : 200).json({ status: result.count ? 'received' : 'duplicate', eventId });
});

export const listEvents = h(async (req, res) => {
  const uid = userId(req);
  const { start, end } = getPeriod(req);
  const { platform, eventName, pixel, limit = '100' } = req.query as Record<string, string>;
  const where = {
    userId: uid, createdAt: { gte: start, lte: end },
    ...(platform ? { platform } : {}), ...(eventName ? { eventName } : {}), ...(pixel ? { pixelId: pixel } : {}),
  };
  const [events, total] = await Promise.all([
    prisma.pixelEvent.findMany({ where, orderBy: { createdAt: 'desc' }, take: Math.min(parseInt(limit, 10) || 100, 500) }),
    prisma.pixelEvent.count({ where }),
  ]);
  res.json({ events, total });
});

export const getFunnel = h(async (req, res) => {
  const uid = userId(req);
  const { start, end } = getPeriod(req);
  const where = { userId: uid, createdAt: { gte: start, lte: end } };
  const [funnel, comClique, visitantes] = await Promise.all([
    prisma.pixelEvent.groupBy({ by: ['eventName'], where, _count: { _all: true } }),
    prisma.pixelEvent.count({ where: { ...where, hasAdClick: true } }),
    prisma.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(DISTINCT data->>'visitorId') AS n FROM "PixelEvent"
      WHERE "userId" = ${uid} AND "createdAt" BETWEEN ${start} AND ${end}`,
  ]);
  const order = new Map(EVENTS.map((e, i) => [e as string, i]));
  res.json({
    funil: funnel
      .map((f) => ({ evento: f.eventName, quantidade: f._count._all }))
      .sort((a, b) => (order.get(a.evento) ?? 99) - (order.get(b.evento) ?? 99)),
    totalEventos: funnel.reduce((a, f) => a + f._count._all, 0),
    comCliqueDeAnuncio: comClique,
    visitantesUnicos: Number(visitantes[0]?.n ?? 0),
  });
});
