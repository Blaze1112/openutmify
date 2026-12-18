import { prisma } from '../utils/prisma';
import { h, userId } from '../lib/http';
import { num, round2 } from '../lib/period';
import { salesWhere } from '../lib/sales';

const GROUPS: Record<string, 'utmSource' | 'utmMedium' | 'utmCampaign' | 'utmContent' | 'utmTerm' | 'product' | 'paymentMethod'> = {
  utm_source: 'utmSource', utm_medium: 'utmMedium', utm_campaign: 'utmCampaign', utm_content: 'utmContent',
  utm_term: 'utmTerm', product: 'product', payment: 'paymentMethod',
};

export const getUtmReport = h(async (req, res) => {
  const uid = userId(req);
  const groupBy = String(req.query.groupBy ?? 'utm_campaign');
  const field = GROUPS[groupBy] ?? 'utmCampaign';
  const sales = await prisma.sale.findMany({ where: salesWhere(req, uid) });

  const g: Record<string, { vendas: number; aprovadas: number; pendentes: number; reembolsadas: number; faturamento: number; custos: number; lucro: number }> = {};
  for (const s of sales) {
    const key = (s[field] as string | null) || 'Não definido';
    g[key] ??= { vendas: 0, aprovadas: 0, pendentes: 0, reembolsadas: 0, faturamento: 0, custos: 0, lucro: 0 };
    const b = g[key];
    b.vendas += 1;
    if (s.saleType === 'APROVADA') {
      b.aprovadas += 1;
      b.faturamento = round2(b.faturamento + num(s.revenue));
      b.custos = round2(b.custos + num(s.cost));
      b.lucro = round2(b.lucro + num(s.revenue) - num(s.cost));
    } else if (s.saleType === 'PENDENTE') b.pendentes += 1;
    else if (s.saleType === 'REEMBOLSADA') b.reembolsadas += 1;
  }

  res.json({
    groupBy,
    resultados: Object.entries(g)
      .map(([chave, v]) => ({ chave, ...v, ticketMedio: v.aprovadas ? round2(v.faturamento / v.aprovadas) : 0 }))
      .sort((a, b) => b.faturamento - a.faturamento),
    total: sales.length,
  });
});
