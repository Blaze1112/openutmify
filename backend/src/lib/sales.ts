import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { getPeriod } from './period';

/** Filtro comum para vendas: período + produto + plataforma + fonte + estado. */
export const salesWhere = (req: Request, uid: string): Prisma.SaleWhereInput => {
  const { start, end } = getPeriod(req);
  const { product, platform, source, saleType, accountId } = req.query as Record<string, string | undefined>;
  return {
    userId: uid,
    createdAt: { gte: start, lte: end },
    ...(product ? { product } : {}),
    ...(source ? { utmSource: { equals: source, mode: 'insensitive' } } : {}),
    ...(saleType ? { saleType } : {}),
    ...(platform || accountId
      ? { campaign: { ...(platform ? { platform } : {}), ...(accountId ? { adAccountId: accountId } : {}) } }
      : {}),
  };
};

/** Filtro de métricas (gasto) coerente com o filtro de vendas. */
export const metricsWhere = (req: Request, uid: string): Prisma.CampaignMetricWhereInput => {
  const { start, end } = getPeriod(req);
  const { platform, accountId } = req.query as Record<string, string | undefined>;
  // métricas são diárias (gravadas ao meio-dia UTC): alarga o intervalo para apanhar o dia inteiro
  const s = new Date(start); s.setUTCHours(0, 0, 0, 0);
  const e = new Date(end); e.setUTCHours(23, 59, 59, 999);
  return {
    date: { gte: s, lte: e },
    campaign: {
      adAccount: { userId: uid, ...(accountId ? { id: accountId } : {}) },
      ...(platform ? { platform } : {}),
    },
  };
};

export const tzOffset = (req: Request): number => {
  const tz = Number((req.query as any).tz ?? 0);
  return Number.isFinite(tz) && Math.abs(tz) <= 14 * 60 ? tz : 0;
};

export const localHour = (d: Date, tz: number) => {
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes() + tz;
  return (((Math.floor(mins / 60)) % 24) + 24) % 24;
};

export const localDay = (d: Date, tz: number) => new Date(d.getTime() + tz * 60000).toISOString().slice(0, 10);
