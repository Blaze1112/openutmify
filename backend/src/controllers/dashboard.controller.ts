import { prisma } from '../utils/prisma';
import { h, userId } from '../lib/http';
import { getPeriod, num, round2 } from '../lib/period';
import { salesWhere, metricsWhere, tzOffset, localHour } from '../lib/sales';

type Bucket = { count: number; revenue: number };
const add = (m: Record<string, Bucket>, k: string, v: number) => {
  m[k] ??= { count: 0, revenue: 0 };
  m[k].count += 1;
  m[k].revenue = round2(m[k].revenue + v);
};

export const getSummary = h(async (req, res) => {
  const uid = userId(req);
  const where = salesWhere(req, uid);
  delete (where as any).saleType; // o resumo separa os estados por si
  const [sales, spendAgg] = await Promise.all([
    prisma.sale.findMany({ where }),
    prisma.campaignMetric.aggregate({ where: metricsWhere(req, uid), _sum: { spend: true } }),
  ]);
  const adSpend = num(spendAgg._sum.spend);

  const approved = sales.filter((s) => s.saleType === 'APROVADA');
  const pending = sales.filter((s) => s.saleType === 'PENDENTE');
  const refunded = sales.filter((s) => s.saleType === 'REEMBOLSADA');
  const chargeback = sales.filter((s) => s.saleType === 'CHARGEBACK');

  const sum = (arr: typeof sales, f: 'amount' | 'revenue' | 'cost') => round2(arr.reduce((a, s) => a + num(s[f]), 0));
  const faturamentoBruto = sum(approved, 'amount');
  const faturamentoLiquido = sum(approved, 'revenue');
  const custos = sum(approved, 'cost');
  const lucro = round2(faturamentoLiquido - custos - adSpend);

  const porPagamento: Record<string, Bucket> = {};
  const porProduto: Record<string, Bucket> = {};
  const porFonte: Record<string, Bucket> = {};
  for (const s of approved) {
    add(porPagamento, s.paymentMethod || 'OUTROS', num(s.revenue));
    add(porProduto, s.product || 'Sem produto', num(s.revenue));
    add(porFonte, s.utmSource || 'Direto / desconhecido', num(s.revenue));
  }

  res.json({
    faturamentoBruto,
    faturamentoLiquido,
    custoAnuncios: round2(adSpend),
    custosProduto: custos,
    lucro,
    roas: adSpend > 0 ? round2(faturamentoLiquido / adSpend) : 0,
    margem: faturamentoLiquido > 0 ? round2((lucro / faturamentoLiquido) * 100) : 0,
    cpa: approved.length && adSpend ? round2(adSpend / approved.length) : 0,
    ticketMedio: approved.length ? round2(faturamentoLiquido / approved.length) : 0,
    totalVendas: approved.length,
    pendentes: { count: pending.length, valor: sum(pending, 'amount') },
    reembolsos: { count: refunded.length, valor: sum(refunded, 'amount') },
    chargebacks: { count: chargeback.length, valor: sum(chargeback, 'amount') },
    taxaReembolso: approved.length + refunded.length ? round2((refunded.length / (approved.length + refunded.length)) * 100) : 0,
    vendasPorPagamento: porPagamento,
    vendasPorProduto: porProduto,
    vendasPorFonte: porFonte,
    atualizadoEm: new Date().toISOString(),
  });
});

export const getProfitByHour = h(async (req, res) => {
  const uid = userId(req);
  const tz = tzOffset(req);
  const where = { ...salesWhere(req, uid), saleType: 'APROVADA' };
  const sales = await prisma.sale.findMany({ where, select: { createdAt: true, revenue: true, cost: true } });

  const hours = Array.from({ length: 24 }, (_, i) => ({
    hora: `${String(i).padStart(2, '0')}:00`, vendas: 0, faturamento: 0, lucro: 0,
  }));
  for (const s of sales) {
    const b = hours[localHour(s.createdAt, tz)];
    b.vendas += 1;
    b.faturamento = round2(b.faturamento + num(s.revenue));
    b.lucro = round2(b.lucro + num(s.revenue) - num(s.cost));
  }
  res.json({ data: hours, periodo: getPeriod(req) });
});

export const getFilters = h(async (req, res) => {
  const uid = userId(req);
  const [products, sources, accounts] = await Promise.all([
    prisma.sale.findMany({ where: { userId: uid }, distinct: ['product'], select: { product: true }, take: 200 }),
    prisma.sale.findMany({ where: { userId: uid, utmSource: { not: null } }, distinct: ['utmSource'], select: { utmSource: true }, take: 200 }),
    prisma.adAccount.findMany({ where: { userId: uid }, select: { id: true, accountName: true, platform: true } }),
  ]);
  res.json({
    produtos: products.map((p) => p.product).filter(Boolean),
    fontes: sources.map((s) => s.utmSource).filter(Boolean),
    contas: accounts,
  });
});
