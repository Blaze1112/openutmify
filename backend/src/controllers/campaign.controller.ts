import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { h, parse, userId, HttpError } from '../lib/http';
import { getPeriod, num, round2 } from '../lib/period';

const PLATFORMS = ['META', 'GOOGLE', 'KWAI', 'TIKTOK', 'TABOOLA', 'OUTRO'] as const;

/** Garante que a campanha pertence ao utilizador autenticado. */
const ownCampaign = async (uid: string, id: string) => {
  const c = await prisma.campaign.findFirst({ where: { id, adAccount: { userId: uid } } });
  if (!c) throw new HttpError(404, 'Campanha não encontrada');
  return c;
};

export const listCampaigns = h(async (req, res) => {
  const uid = userId(req);
  const { platform, status, accountId, search } = req.query as Record<string, string | undefined>;
  const { start, end } = getPeriod(req);

  const campaigns = await prisma.campaign.findMany({
    where: {
      adAccount: { userId: uid },
      status: status ? status : { not: 'DELETED' },
      ...(platform ? { platform } : {}),
      ...(accountId ? { adAccountId: accountId } : {}),
      ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
    },
    include: {
      adAccount: { select: { id: true, platform: true, accountName: true, isConnected: true } },
      metrics: { where: { date: { gte: start, lte: end } } },
      sales: { where: { createdAt: { gte: start, lte: end }, saleType: 'APROVADA' }, select: { revenue: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });

  res.json({
    campaigns: campaigns.map(({ metrics, sales, ...c }) => {
      const spend = metrics.reduce((a, m) => a + num(m.spend), 0);
      const impressions = metrics.reduce((a, m) => a + m.impressions, 0);
      const clicks = metrics.reduce((a, m) => a + m.clicks, 0);
      const revenue = sales.reduce((a, s) => a + num(s.revenue), 0);
      return {
        ...c,
        spend: round2(spend),
        impressions,
        clicks,
        vendas: sales.length,
        faturamento: round2(revenue),
        lucro: round2(revenue - spend),
        roas: spend > 0 ? round2(revenue / spend) : 0,
        cpa: sales.length ? round2(spend / sales.length) : 0,
        ctr: impressions ? round2((clicks / impressions) * 100) : 0,
      };
    }),
  });
});

export const getCampaign = h(async (req, res) => {
  const uid = userId(req);
  await ownCampaign(uid, req.params.id);
  const campaign = await prisma.campaign.findUnique({
    where: { id: req.params.id },
    include: {
      adAccount: { select: { id: true, platform: true, accountName: true, isConnected: true } },
      adSets: { include: { ads: true } },
      sales: { orderBy: { createdAt: 'desc' }, take: 50 },
      metrics: { orderBy: { date: 'desc' }, take: 30 },
    },
  });
  res.json({ campaign });
});

const createSchema = z.object({
  adAccountId: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  status: z.enum(['ACTIVE', 'PAUSED']).default('ACTIVE'),
  budget: z.coerce.number().nonnegative().optional(),
  externalId: z.string().max(100).optional(),
});

export const createCampaign = h(async (req, res) => {
  const uid = userId(req);
  const body = parse(createSchema, req.body);
  const account = await prisma.adAccount.findFirst({ where: { id: body.adAccountId, userId: uid } });
  if (!account) throw new HttpError(404, 'Conta de anúncio não encontrada');
  const campaign = await prisma.campaign.create({ data: { ...body, platform: account.platform } });
  res.status(201).json({ campaign });
});

export const updateCampaignStatus = h(async (req, res) => {
  const uid = userId(req);
  const { status } = parse(z.object({ status: z.enum(['ACTIVE', 'PAUSED', 'DELETED']) }), req.body);
  await ownCampaign(uid, req.params.id);
  // TODO integração: quando a conta estiver ligada via OAuth, propagar o estado para a API da rede.
  const campaign = await prisma.campaign.update({ where: { id: req.params.id }, data: { status } });
  res.json({ campaign });
});

export const updateCampaignBudget = h(async (req, res) => {
  const uid = userId(req);
  const { budget } = parse(z.object({ budget: z.coerce.number().nonnegative() }), req.body);
  await ownCampaign(uid, req.params.id);
  const campaign = await prisma.campaign.update({ where: { id: req.params.id }, data: { budget } });
  res.json({ campaign });
});

const metricSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'formato AAAA-MM-DD'),
  spend: z.coerce.number().nonnegative(),
  impressions: z.coerce.number().int().nonnegative().default(0),
  clicks: z.coerce.number().int().nonnegative().default(0),
  conversions: z.coerce.number().int().nonnegative().default(0),
});

/** Regista (ou substitui) o gasto diário de uma campanha — usado enquanto não há sincronização automática. */
export const upsertMetric = h(async (req, res) => {
  const uid = userId(req);
  await ownCampaign(uid, req.params.id);
  const m = parse(metricSchema, req.body);
  const date = new Date(`${m.date}T12:00:00.000Z`);
  const derived = {
    ctr: m.impressions ? (m.clicks / m.impressions) * 100 : 0,
    cpc: m.clicks ? m.spend / m.clicks : 0,
    cpm: m.impressions ? (m.spend / m.impressions) * 1000 : 0,
    cpa: m.conversions ? m.spend / m.conversions : 0,
  };
  const data = { spend: m.spend, impressions: m.impressions, clicks: m.clicks, conversions: m.conversions, ...derived };
  const metric = await prisma.campaignMetric.upsert({
    where: { campaignId_date: { campaignId: req.params.id, date } },
    create: { campaignId: req.params.id, date, ...data },
    update: data,
  });
  res.json({ metric });
});

export const listAdAccounts = h(async (req, res) => {
  const accounts = await prisma.adAccount.findMany({
    where: { userId: userId(req) },
    select: { id: true, platform: true, accountId: true, accountName: true, isConnected: true, createdAt: true,
      _count: { select: { campaigns: true } } },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ accounts });
});

const accountSchema = z.object({
  platform: z.enum(PLATFORMS),
  accountName: z.string().trim().min(1).max(200),
  accountId: z.string().trim().max(100).default(''),
});

export const createAdAccount = h(async (req, res) => {
  const body = parse(accountSchema, req.body);
  const account = await prisma.adAccount.create({
    data: { ...body, accountId: body.accountId || `manual_${Date.now()}`, userId: userId(req), isConnected: false },
    select: { id: true, platform: true, accountId: true, accountName: true, isConnected: true, createdAt: true },
  });
  res.status(201).json({ account });
});

export const deleteAdAccount = h(async (req, res) => {
  const r = await prisma.adAccount.deleteMany({ where: { id: req.params.id, userId: userId(req) } });
  if (!r.count) throw new HttpError(404, 'Conta de anúncio não encontrada');
  res.status(204).end();
});
