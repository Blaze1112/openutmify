import { prisma } from '../utils/prisma';
import { HttpError } from './http';
import { idFromUtm } from './meta';

export const userByApiKey = async (key: unknown) => {
  if (typeof key !== 'string' || key.length < 10) throw new HttpError(401, 'Chave de API inválida');
  const user = await prisma.user.findUnique({ where: { apiKey: key }, select: { id: true } });
  if (!user) throw new HttpError(401, 'Chave de API inválida');
  return user;
};

/** Lê o primeiro valor definido entre vários caminhos ("a.b.c"). */
export const pick = (obj: any, ...paths: string[]): any => {
  for (const p of paths) {
    const v = p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
};

const STATUS: Record<string, string> = {
  approved: 'APROVADA', paid: 'APROVADA', complete: 'APROVADA', completed: 'APROVADA', aprovada: 'APROVADA',
  aprovado: 'APROVADA', pago: 'APROVADA', succeeded: 'APROVADA', purchase_approved: 'APROVADA',
  pending: 'PENDENTE', waiting_payment: 'PENDENTE', pendente: 'PENDENTE', billet_printed: 'PENDENTE',
  pix_generated: 'PENDENTE', waiting: 'PENDENTE', processing: 'PENDENTE',
  refunded: 'REEMBOLSADA', refund: 'REEMBOLSADA', reembolsada: 'REEMBOLSADA', reembolsado: 'REEMBOLSADA',
  chargeback: 'CHARGEBACK', chargedback: 'CHARGEBACK', dispute: 'CHARGEBACK',
  refused: 'RECUSADA', canceled: 'RECUSADA', cancelled: 'RECUSADA', recusada: 'RECUSADA', expired: 'RECUSADA',
};
export const normalizeStatus = (s: unknown) => STATUS[String(s ?? 'approved').toLowerCase().trim()] ?? 'PENDENTE';

const PAYMENT: Record<string, string> = {
  pix: 'PIX', credit_card: 'CARTAO', card: 'CARTAO', cartao: 'CARTAO', cartão: 'CARTAO', credit: 'CARTAO',
  boleto: 'BOLETO', billet: 'BOLETO', bank_slip: 'BOLETO', mpesa: 'MPESA', 'm-pesa': 'MPESA', emola: 'EMOLA',
};
export const normalizePayment = (p: unknown) => PAYMENT[String(p ?? '').toLowerCase().trim()] ?? (p ? String(p).toUpperCase().slice(0, 20) : 'OUTROS');

/** Valores podem chegar em reais (99.9) ou em cêntimos inteiros quando `amount_in_cents` = true. */
export const money = (v: unknown, cents = false) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v ?? 0);
  if (!Number.isFinite(n)) return 0;
  return cents ? n / 100 : n;
};

/** Procura a campanha pelo utm_campaign: aceita "Nome", "Nome|ID" ou o ID externo. */
export const findCampaign = async (uid: string, utmCampaign?: string | null, utmId?: string | null) => {
  if (!utmCampaign && !utmId) return null;
  const parts = (utmCampaign ?? '').split('|').map((p) => p.trim()).filter(Boolean);
  const ids = [utmId, parts.length > 1 ? parts[parts.length - 1] : undefined].filter(Boolean) as string[];
  const name = parts[0];
  return prisma.campaign.findFirst({
    where: {
      adAccount: { userId: uid },
      OR: [
        ...(ids.length ? [{ externalId: { in: ids } }] : []),
        ...(name ? [{ name: { equals: name, mode: 'insensitive' as const } }] : []),
      ],
    },
    select: { id: true },
  });
};

/**
 * Atribui uma venda a anúncio → conjunto → campanha a partir das UTMs.
 * Convenção dos parâmetros de URL da Meta (ver gerador de UTMs):
 *   utm_campaign = {{campaign.name}}|{{campaign.id}}
 *   utm_medium   = {{adset.name}}|{{adset.id}}
 *   utm_content  = {{ad.name}}|{{ad.id}}
 */
export const attribute = async (
  uid: string,
  utm: { utm_campaign?: string | null; utm_medium?: string | null; utm_content?: string | null; utm_id?: string | null },
): Promise<{ campaignId: string | null; adSetId: string | null; adId: string | null }> => {
  const owner = { campaign: { adAccount: { userId: uid } } };
  const adExt = idFromUtm(utm.utm_content);
  if (adExt) {
    const ad = await prisma.ad.findFirst({ where: { externalId: adExt, adSet: owner }, select: { id: true, adSetId: true, adSet: { select: { campaignId: true } } } });
    if (ad) return { campaignId: ad.adSet.campaignId, adSetId: ad.adSetId, adId: ad.id };
  }
  const setExt = idFromUtm(utm.utm_medium);
  if (setExt) {
    const set = await prisma.adSet.findFirst({ where: { externalId: setExt, ...owner }, select: { id: true, campaignId: true } });
    if (set) return { campaignId: set.campaignId, adSetId: set.id, adId: null };
  }
  const c = await findCampaign(uid, utm.utm_campaign, utm.utm_id);
  return { campaignId: c?.id ?? null, adSetId: null, adId: null };
};
