import { prisma } from '../utils/prisma';
import { h, userId } from '../lib/http';
import { getPeriod, num, round2 } from '../lib/period';

/**
 * Que criativo está a vender: anúncios sincronizados da Meta (com gasto) +
 * vendas cujo utm_content não corresponde a um anúncio conhecido (sem gasto).
 */
export const creativeReport = h(async (req, res) => {
  const uid = userId(req);
  const { start, end } = getPeriod(req);
  const { campaignId } = req.query as Record<string, string | undefined>;
  const s0 = new Date(start); s0.setUTCHours(0, 0, 0, 0);
  const e0 = new Date(end); e0.setUTCHours(23, 59, 59, 999);

  const ads = await prisma.ad.findMany({
    where: { adSet: { campaign: { adAccount: { userId: uid }, ...(campaignId ? { id: campaignId } : {}) } } },
    include: {
      adSet: { select: { name: true, campaign: { select: { id: true, name: true } } } },
      metrics: { where: { date: { gte: s0, lte: e0 } } },
      sales: { where: { createdAt: { gte: start, lte: end } }, select: { saleType: true, revenue: true, cost: true } },
    },
  });

  const rows = ads.map((a) => {
    const spend = a.metrics.reduce((x, m) => x + num(m.spend), 0);
    const impressions = a.metrics.reduce((x, m) => x + m.impressions, 0);
    const clicks = a.metrics.reduce((x, m) => x + m.clicks, 0);
    const ok = a.sales.filter((v) => v.saleType === 'APROVADA');
    const revenue = ok.reduce((x, v) => x + num(v.revenue), 0);
    const cost = ok.reduce((x, v) => x + num(v.cost), 0);
    return {
      id: a.id, externalId: a.externalId, name: a.name, status: a.effectiveStatus || a.status,
      thumbnailUrl: a.thumbnailUrl, previewUrl: a.previewUrl,
      campanha: a.adSet.campaign.name, campaignId: a.adSet.campaign.id, conjunto: a.adSet.name,
      spend: round2(spend), impressions, clicks, ctr: impressions ? round2((clicks / impressions) * 100) : 0,
      vendas: ok.length, pendentes: a.sales.filter((v) => v.saleType === 'PENDENTE').length,
      faturamento: round2(revenue), lucro: round2(revenue - cost - spend),
      roas: spend > 0 ? round2(revenue / spend) : 0, cpa: ok.length && spend ? round2(spend / ok.length) : 0,
      origem: 'META' as const,
    };
  }).filter((r) => r.spend > 0 || r.vendas > 0 || r.pendentes > 0 || r.status === 'ACTIVE');

  // Vendas por utm_content que não ficaram ligadas a um anúncio sincronizado
  const loose = campaignId ? [] : await prisma.sale.groupBy({
    by: ['utmContent'],
    where: { userId: uid, adId: null, utmContent: { not: null }, createdAt: { gte: start, lte: end }, saleType: 'APROVADA' },
    _count: { _all: true }, _sum: { revenue: true, cost: true },
  });
  const extra = loose.map((l) => {
    const revenue = num(l._sum.revenue);
    return {
      id: `utm:${l.utmContent}`, externalId: null, name: l.utmContent!, status: null, thumbnailUrl: null, previewUrl: null,
      campanha: null, campaignId: null, conjunto: null, spend: 0, impressions: 0, clicks: 0, ctr: 0,
      vendas: l._count._all, pendentes: 0, faturamento: round2(revenue), lucro: round2(revenue - num(l._sum.cost)),
      roas: 0, cpa: 0, origem: 'UTM' as const,
    };
  });

  res.json({ criativos: [...rows, ...extra].sort((a, b) => b.faturamento - a.faturamento || b.spend - a.spend) });
});
