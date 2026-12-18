import { prisma } from '../utils/prisma';
import { h, userId } from '../lib/http';
import { getPeriod, num, round2 } from '../lib/period';
import { salesWhere, metricsWhere, tzOffset, localDay } from '../lib/sales';

type Day = { data: string; vendas: number; pendentes: number; reembolsos: number; gastos: number; faturamento: number; custos: number; lucro: number; roas: number; cpa: number };

export const getDailyReport = h(async (req, res) => {
  const uid = userId(req);
  const tz = tzOffset(req);
  const { start, end } = getPeriod(req);
  const [sales, metrics] = await Promise.all([
    prisma.sale.findMany({ where: salesWhere(req, uid), select: { createdAt: true, revenue: true, cost: true, saleType: true } }),
    prisma.campaignMetric.findMany({ where: metricsWhere(req, uid), select: { date: true, spend: true } }),
  ]);

  const days: Record<string, Day> = {};
  const day = (k: string) => (days[k] ??= { data: k, vendas: 0, pendentes: 0, reembolsos: 0, gastos: 0, faturamento: 0, custos: 0, lucro: 0, roas: 0, cpa: 0 });
  // cria todas as linhas do período, mesmo as vazias (máx. 400 dias)
  for (let t = start.getTime(), i = 0; t <= end.getTime() && i < 400; t += 86400000, i++) day(localDay(new Date(t), tz));

  for (const s of sales) {
    const d = day(localDay(s.createdAt, tz));
    if (s.saleType === 'APROVADA') {
      d.vendas += 1;
      d.faturamento += num(s.revenue);
      d.custos += num(s.cost);
    } else if (s.saleType === 'PENDENTE') d.pendentes += 1;
    else if (s.saleType === 'REEMBOLSADA') d.reembolsos += 1;
  }
  for (const m of metrics) day(m.date.toISOString().slice(0, 10)).gastos += num(m.spend);

  const rows = Object.values(days)
    .map((d) => ({
      ...d,
      gastos: round2(d.gastos), faturamento: round2(d.faturamento), custos: round2(d.custos),
      lucro: round2(d.faturamento - d.custos - d.gastos),
      roas: d.gastos > 0 ? round2(d.faturamento / d.gastos) : 0,
      cpa: d.vendas && d.gastos ? round2(d.gastos / d.vendas) : 0,
    }))
    .sort((a, b) => b.data.localeCompare(a.data));

  const tot = rows.reduce((a, r) => ({ vendas: a.vendas + r.vendas, gastos: a.gastos + r.gastos, faturamento: a.faturamento + r.faturamento, lucro: a.lucro + r.lucro }),
    { vendas: 0, gastos: 0, faturamento: 0, lucro: 0 });

  res.json({
    dias: rows,
    totais: { vendas: tot.vendas, gastos: round2(tot.gastos), faturamento: round2(tot.faturamento), lucro: round2(tot.lucro),
      roas: tot.gastos ? round2(tot.faturamento / tot.gastos) : 0 },
  });
});
