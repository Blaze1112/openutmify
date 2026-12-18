import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { h, parse, userId, HttpError } from '../lib/http';
import { userByApiKey, pick, normalizeStatus, normalizePayment, money, attribute } from '../lib/ingest';
import { salesWhere } from '../lib/sales';
import { round2 } from '../lib/period';

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id'] as const;

/**
 * Webhook genérico de vendas: POST /api/webhooks/sales/:apiKey
 * Aceita o formato próprio (ver README) e os nomes de campo mais comuns das plataformas de checkout.
 * É idempotente por order_id: reenvios actualizam o estado da venda (ex.: pendente → aprovada → reembolsada).
 */
export const salesWebhook = h(async (req, res) => {
  const { id: uid } = await userByApiKey(req.params.apiKey);
  const b = req.body ?? {};

  const orderId = String(pick(b, 'order_id', 'orderId', 'id', 'transaction', 'data.purchase.transaction', 'data.id') ?? '');
  if (!orderId) throw new HttpError(400, 'order_id é obrigatório');

  const cents = Boolean(pick(b, 'amount_in_cents', 'cents'));
  const amount = money(pick(b, 'amount', 'value', 'total', 'price', 'data.purchase.price.value', 'Commissions.charge_amount'), cents);
  const fee = money(pick(b, 'fee', 'gateway_fee', 'taxa', 'Commissions.kiwify_fee'), cents);
  const revenue = money(pick(b, 'net_amount', 'revenue', 'liquido', 'Commissions.my_commission'), cents) || Math.max(amount - fee, 0);
  const productCost = money(pick(b, 'product_cost', 'cost', 'custo'), cents);

  const tracking = pick(b, 'tracking', 'utms', 'TrackingParameters', 'data.purchase.origin') ?? {};
  const utm: Record<string, string | undefined> = {};
  for (const k of UTM_KEYS) {
    const v = pick(b, k) ?? pick(tracking, k);
    utm[k] = v != null ? String(v).slice(0, 300) : undefined;
  }
  const visitorId = pick(b, 'visitor_id', 'sck', 'src') ?? pick(tracking, 'visitor_id', 'sck', 'src');
  let clickId = pick(b, 'click_id', 'fbclid', 'gclid', 'ttclid') ?? pick(tracking, 'click_id', 'fbclid', 'gclid', 'ttclid');

  // Sem UTMs no checkout? Recupera-as do último evento do pixel deste visitante.
  if (!utm.utm_campaign && !utm.utm_source && visitorId) {
    // último evento deste visitante que trouxe UTMs (eventos posteriores podem vir sem elas)
    const [ev] = await prisma.$queryRaw<{ data: any; clickId: string | null }[]>`
      SELECT data, "clickId" FROM "PixelEvent"
      WHERE "userId" = ${uid} AND data->>'visitorId' = ${String(visitorId)}
        AND (data->'utm'->>'utm_campaign' IS NOT NULL OR data->'utm'->>'utm_source' IS NOT NULL)
      ORDER BY "createdAt" DESC LIMIT 1`;
    const d = (ev?.data ?? {}) as Record<string, any>;
    for (const k of UTM_KEYS) utm[k] ??= d.utm?.[k];
    clickId ??= ev?.clickId ?? undefined;
  }

  const attr = await attribute(uid, utm);
  const createdAtRaw = pick(b, 'created_at', 'createdAt', 'approved_date', 'data.purchase.approved_date');
  const createdAt = createdAtRaw ? new Date(typeof createdAtRaw === 'number' && createdAtRaw < 1e12 ? createdAtRaw * 1000 : createdAtRaw) : new Date();

  const data = {
    product: String(pick(b, 'product', 'product_name', 'Product.product_name', 'data.product.name') ?? 'Sem produto').slice(0, 200),
    productId: pick(b, 'product_id', 'Product.product_id', 'data.product.id')?.toString(),
    paymentMethod: normalizePayment(pick(b, 'payment_method', 'paymentMethod', 'data.purchase.payment.type')),
    saleType: normalizeStatus(pick(b, 'status', 'order_status', 'event', 'data.purchase.status')),
    amount, revenue, cost: productCost, profit: round2(revenue - productCost), roas: 0,
    utmSource: utm.utm_source, utmMedium: utm.utm_medium, utmCampaign: utm.utm_campaign,
    utmContent: utm.utm_content, utmTerm: utm.utm_term,
    clickId: clickId ? String(clickId).slice(0, 500) : undefined,
    ...attr,
  };

  const existing = await prisma.sale.findUnique({ where: { userId_orderId: { userId: uid, orderId } } });
  const sale = existing
    ? await prisma.sale.update({ where: { id: existing.id }, data })
    : await prisma.sale.create({ data: { ...data, userId: uid, orderId, createdAt: isNaN(createdAt.getTime()) ? new Date() : createdAt } });

  res.status(existing ? 200 : 201).json({ status: existing ? 'updated' : 'created', id: sale.id, saleType: sale.saleType, attributed: Boolean(attr.campaignId), ad: Boolean(attr.adId) });
});

export const listSales = h(async (req, res) => {
  const uid = userId(req);
  const { limit = '100', offset = '0', search } = req.query as Record<string, string>;
  const where = {
    ...salesWhere(req, uid),
    ...(search ? { OR: [{ orderId: { contains: search } }, { product: { contains: search, mode: 'insensitive' as const } }] } : {}),
  };
  const [sales, total] = await Promise.all([
    prisma.sale.findMany({
      where, orderBy: { createdAt: 'desc' },
      take: Math.min(parseInt(limit, 10) || 100, 500), skip: parseInt(offset, 10) || 0,
      include: { campaign: { select: { name: true, platform: true } } },
    }),
    prisma.sale.count({ where }),
  ]);
  res.json({ sales, total });
});

const manualSchema = z.object({
  product: z.string().trim().min(1).max(200),
  amount: z.coerce.number().nonnegative(),
  paymentMethod: z.string().default('PIX'),
  status: z.string().default('approved'),
  utm_source: z.string().optional(),
  utm_campaign: z.string().optional(),
  utm_medium: z.string().optional(),
  utm_content: z.string().optional(),
});

/** Venda manual pelo dashboard (útil para testar ou registar vendas offline). */
export const createManualSale = h(async (req, res) => {
  const uid = userId(req);
  const b = parse(manualSchema, req.body);
  const attr = await attribute(uid, b);
  const sale = await prisma.sale.create({
    data: {
      userId: uid, orderId: `manual_${Date.now()}`, product: b.product, amount: b.amount, revenue: b.amount,
      cost: 0, profit: b.amount, roas: 0, paymentMethod: normalizePayment(b.paymentMethod), saleType: normalizeStatus(b.status),
      utmSource: b.utm_source, utmCampaign: b.utm_campaign, utmMedium: b.utm_medium, utmContent: b.utm_content, ...attr,
    },
  });
  res.status(201).json({ sale });
});

export const deleteSale = h(async (req, res) => {
  const r = await prisma.sale.deleteMany({ where: { id: req.params.id, userId: userId(req) } });
  if (!r.count) throw new HttpError(404, 'Venda não encontrada');
  res.status(204).end();
});
