import { prisma } from '../utils/prisma';
import { HttpError } from '../lib/http';
import { decrypt } from '../lib/crypto';
import { graphAll, graphGet, graphPost, fromMinor, toMinor, MetaError } from '../lib/meta';

const noon = (ymd: string) => new Date(`${ymd}T12:00:00.000Z`);
const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Token desencriptado da ligação Meta de uma conta de anúncio do utilizador. */
export async function accountToken(uid: string, adAccountId: string) {
  const account = await prisma.adAccount.findFirst({
    where: { id: adAccountId, userId: uid },
    include: { connection: true },
  });
  if (!account) throw new HttpError(404, 'Conta de anúncio não encontrada');
  if (account.platform !== 'META' || !account.connection) {
    throw new HttpError(400, 'Esta conta não está ligada à Meta');
  }
  if (account.connection.invalidAt) {
    throw new HttpError(401, 'A ligação à Meta expirou. Volte a ligar a conta em Integrações → Meta.');
  }
  return { account, token: decrypt(account.connection.accessToken) };
}

/** Marca a ligação como inválida quando a Meta recusa o token. */
export async function handleMetaError(e: unknown, connectionId?: string | null): Promise<never> {
  if (e instanceof MetaError && e.isAuth && connectionId && e.code === 190) {
    await prisma.metaConnection.update({ where: { id: connectionId }, data: { invalidAt: new Date() } }).catch(() => {});
  }
  throw e;
}

type SyncResult = { campaigns: number; adSets: number; ads: number; days: number };

/**
 * Importa campanhas, conjuntos, anúncios (com miniatura do criativo) e as métricas diárias
 * (nível campanha e nível anúncio) dos últimos `days` dias.
 */
export async function syncAccount(uid: string, adAccountId: string, days = 7): Promise<SyncResult> {
  const { account, token } = await accountToken(uid, adAccountId);
  const act = account.accountId.startsWith('act_') ? account.accountId : `act_${account.accountId}`;
  const cur = account.currency;
  const until = new Date();
  const since = new Date(until.getTime() - (Math.max(1, Math.min(days, 90)) - 1) * 86400000);
  const time_range = { since: ymd(since), until: ymd(until) };

  try {
    const [campaigns, adsets, ads, campInsights, adInsights] = await Promise.all([
      graphAll(`${act}/campaigns`, token, { fields: 'id,name,status,effective_status,objective,daily_budget,lifetime_budget' }),
      graphAll(`${act}/adsets`, token, { fields: 'id,name,campaign_id,status,effective_status,daily_budget,lifetime_budget' }),
      graphAll(`${act}/ads`, token, { fields: 'id,name,adset_id,campaign_id,status,effective_status,creative{id,thumbnail_url,image_url},preview_shareable_link' }),
      graphAll(`${act}/insights`, token, { level: 'campaign', time_increment: 1, time_range, fields: 'campaign_id,spend,impressions,inline_link_clicks', limit: 500 }),
      graphAll(`${act}/insights`, token, { level: 'ad', time_increment: 1, time_range, fields: 'ad_id,spend,impressions,inline_link_clicks', limit: 500 }),
    ]);

    // Campanhas
    const campMap = new Map<string, string>();
    for (const c of campaigns) {
      const budgetType = c.daily_budget && Number(c.daily_budget) > 0 ? 'DAILY' : c.lifetime_budget && Number(c.lifetime_budget) > 0 ? 'LIFETIME' : null;
      const data = {
        name: c.name, status: c.status, effectiveStatus: c.effective_status, objective: c.objective, platform: 'META',
        budgetType, budget: budgetType === 'DAILY' ? fromMinor(c.daily_budget, cur) : budgetType === 'LIFETIME' ? fromMinor(c.lifetime_budget, cur) : null,
      };
      const row = await prisma.campaign.upsert({
        where: { adAccountId_externalId: { adAccountId: account.id, externalId: c.id } },
        create: { ...data, adAccountId: account.id, externalId: c.id },
        update: data,
        select: { id: true },
      });
      campMap.set(c.id, row.id);
    }

    // Conjuntos de anúncios
    const setMap = new Map<string, string>();
    for (const s of adsets) {
      const campaignId = campMap.get(s.campaign_id);
      if (!campaignId) continue;
      const budgetType = s.daily_budget && Number(s.daily_budget) > 0 ? 'DAILY' : s.lifetime_budget && Number(s.lifetime_budget) > 0 ? 'LIFETIME' : null;
      const data = {
        name: s.name, status: s.status, effectiveStatus: s.effective_status, budgetType,
        budget: budgetType === 'DAILY' ? fromMinor(s.daily_budget, cur) : budgetType === 'LIFETIME' ? fromMinor(s.lifetime_budget, cur) : null,
      };
      const row = await prisma.adSet.upsert({
        where: { campaignId_externalId: { campaignId, externalId: s.id } },
        create: { ...data, campaignId, externalId: s.id },
        update: data,
        select: { id: true },
      });
      setMap.set(s.id, row.id);
    }

    // Anúncios + criativo
    const adMap = new Map<string, string>();
    for (const a of ads) {
      const adSetId = setMap.get(a.adset_id);
      if (!adSetId) continue;
      const data = {
        name: a.name, status: a.status, effectiveStatus: a.effective_status,
        creativeId: a.creative?.id ?? null,
        thumbnailUrl: a.creative?.thumbnail_url ?? a.creative?.image_url ?? null,
        previewUrl: a.preview_shareable_link ?? null,
      };
      const row = await prisma.ad.upsert({
        where: { adSetId_externalId: { adSetId, externalId: a.id } },
        create: { ...data, adSetId, externalId: a.id },
        update: data,
        select: { id: true },
      });
      adMap.set(a.id, row.id);
    }

    // Métricas diárias (substitui o que existia no período)
    const metric = (r: any) => ({
      spend: Number(r.spend ?? 0), impressions: Number(r.impressions ?? 0), clicks: Number(r.inline_link_clicks ?? 0),
    });
    for (const r of campInsights) {
      const campaignId = campMap.get(r.campaign_id);
      if (!campaignId) continue;
      const m = metric(r);
      const derived = {
        ctr: m.impressions ? (m.clicks / m.impressions) * 100 : 0,
        cpc: m.clicks ? m.spend / m.clicks : 0,
        cpm: m.impressions ? (m.spend / m.impressions) * 1000 : 0,
      };
      await prisma.campaignMetric.upsert({
        where: { campaignId_date: { campaignId, date: noon(r.date_start) } },
        create: { campaignId, date: noon(r.date_start), ...m, ...derived },
        update: { ...m, ...derived },
      });
    }
    for (const r of adInsights) {
      const adId = adMap.get(r.ad_id);
      if (!adId) continue;
      await prisma.adMetric.upsert({
        where: { adId_date: { adId, date: noon(r.date_start) } },
        create: { adId, date: noon(r.date_start), ...metric(r) },
        update: metric(r),
      });
    }

    await prisma.adAccount.update({ where: { id: account.id }, data: { lastSyncAt: new Date(), syncError: null, isConnected: true } });
    return { campaigns: campMap.size, adSets: setMap.size, ads: adMap.size, days };
  } catch (e) {
    await prisma.adAccount.update({
      where: { id: account.id },
      data: { syncError: e instanceof Error ? e.message.slice(0, 500) : 'Erro desconhecido' },
    }).catch(() => {});
    return handleMetaError(e, account.connectionId);
  }
}

/** Liga/pausa um objecto (campanha, conjunto ou anúncio) na Meta. */
export async function setMetaStatus(uid: string, adAccountId: string, externalId: string, status: 'ACTIVE' | 'PAUSED') {
  const { account, token } = await accountToken(uid, adAccountId);
  try {
    await graphPost(externalId, token, { status });
  } catch (e) {
    return handleMetaError(e, account.connectionId);
  }
}

/** Altera o orçamento (diário ou vitalício, conforme o objecto já tem) na Meta. */
export async function setMetaBudget(uid: string, adAccountId: string, externalId: string, budgetType: string, amount: number) {
  const { account, token } = await accountToken(uid, adAccountId);
  const field = budgetType === 'LIFETIME' ? 'lifetime_budget' : 'daily_budget';
  try {
    await graphPost(externalId, token, { [field]: toMinor(amount, account.currency) });
  } catch (e) {
    return handleMetaError(e, account.connectionId);
  }
}

/** Contas de anúncio visíveis para uma ligação Meta. */
export async function listRemoteAccounts(uid: string, connectionId: string) {
  const conn = await prisma.metaConnection.findFirst({ where: { id: connectionId, userId: uid } });
  if (!conn) throw new HttpError(404, 'Ligação não encontrada');
  const token = decrypt(conn.accessToken);
  try {
    return await graphAll('me/adaccounts', token, { fields: 'id,account_id,name,currency,timezone_name,account_status' });
  } catch (e) {
    return handleMetaError(e, conn.id);
  }
}

export const whoAmI = (token: string) => graphGet('me', token, { fields: 'id,name' }) as Promise<{ id: string; name: string }>;
