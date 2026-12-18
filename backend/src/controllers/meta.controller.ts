import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { Request, Response } from 'express';
import { prisma } from '../utils/prisma';
import { h, parse, userId, HttpError } from '../lib/http';
import { encrypt } from '../lib/crypto';
import { graphGet, META_VERSION, metaConfigured } from '../lib/meta';
import { syncAccount, listRemoteAccounts, whoAmI } from '../services/meta.service';

const SECRET = process.env.JWT_SECRET || 'dev-only-secret';
const publicUrl = (req: Request) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const redirectUri = (req: Request) => `${publicUrl(req)}/api/meta/oauth/callback`;
const SCOPES = 'ads_read,ads_management,business_management';

const connSelect = { id: true, fbUserId: true, fbUserName: true, expiresAt: true, source: true, invalidAt: true, createdAt: true } as const;

export const config = h(async (_req, res) => {
  res.json({ oauth: metaConfigured(), version: META_VERSION(), encryption: /^[0-9a-f]{64}$/i.test(process.env.ENCRYPTION_KEY || '') });
});

/** URL do diálogo de login do Facebook. O `state` assinado liga o retorno ao utilizador. */
export const oauthUrl = h(async (req, res) => {
  if (!metaConfigured()) throw new HttpError(503, 'A app da Meta ainda não está configurada no servidor (META_APP_ID / META_APP_SECRET).');
  const state = jwt.sign({ uid: userId(req), n: crypto.randomBytes(8).toString('hex') }, SECRET, { expiresIn: '15m' });
  const p = new URLSearchParams({ client_id: process.env.META_APP_ID!, redirect_uri: redirectUri(req), state, response_type: 'code' });
  if (process.env.META_CONFIG_ID) p.set('config_id', process.env.META_CONFIG_ID);
  else p.set('scope', SCOPES);
  res.json({ url: `https://www.facebook.com/${META_VERSION()}/dialog/oauth?${p}` });
});

/** Retorno do Facebook: troca o código por um token de longa duração e guarda-o encriptado. */
export const oauthCallback = async (req: Request, res: Response) => {
  const back = (q: string) => res.redirect(302, `/dashboard/integracoes/meta?${q}`);
  try {
    const { code, state, error_description } = req.query as Record<string, string>;
    if (!code) return back(`erro=${encodeURIComponent(error_description || 'Autorização cancelada')}`);
    let uid: string;
    try { uid = (jwt.verify(state, SECRET) as any).uid; } catch { return back('erro=Sess%C3%A3o%20expirada%2C%20tente%20de%20novo'); }

    const short = await graphGet('oauth/access_token', null, {
      client_id: process.env.META_APP_ID, client_secret: process.env.META_APP_SECRET, redirect_uri: redirectUri(req), code,
    });
    const long = await graphGet('oauth/access_token', null, {
      grant_type: 'fb_exchange_token', client_id: process.env.META_APP_ID, client_secret: process.env.META_APP_SECRET,
      fb_exchange_token: short.access_token,
    });
    const token: string = long.access_token || short.access_token;
    const expiresIn = Number(long.expires_in || short.expires_in || 0);
    const me = await whoAmI(token);
    await saveConnection(uid, me, token, expiresIn ? new Date(Date.now() + expiresIn * 1000) : null, 'OAUTH');
    back('ok=1');
  } catch (e: any) {
    back(`erro=${encodeURIComponent(e?.message || 'Falha ao ligar à Meta')}`);
  }
};

const saveConnection = (uid: string, me: { id: string; name: string }, token: string, expiresAt: Date | null, source: string) =>
  prisma.metaConnection.upsert({
    where: { userId_fbUserId: { userId: uid, fbUserId: me.id } },
    create: { userId: uid, fbUserId: me.id, fbUserName: me.name || me.id, accessToken: encrypt(token), expiresAt, source },
    update: { fbUserName: me.name || me.id, accessToken: encrypt(token), expiresAt, source, invalidAt: null },
    select: connSelect,
  });

/** Alternativa ao OAuth: token de utilizador do sistema (Business Manager) colado pelo utilizador. */
export const connectToken = h(async (req, res) => {
  const { accessToken } = parse(z.object({ accessToken: z.string().trim().min(20).max(1000) }), req.body);
  let me;
  try { me = await whoAmI(accessToken); } catch { throw new HttpError(400, 'A Meta recusou este token. Confirme que tem as permissões ads_read e ads_management.'); }
  const conn = await saveConnection(userId(req), me, accessToken, null, 'TOKEN');
  res.status(201).json({ connection: conn });
});

export const listConnections = h(async (req, res) => {
  const connections = await prisma.metaConnection.findMany({
    where: { userId: userId(req) },
    select: { ...connSelect, adAccounts: { select: { id: true, accountId: true, accountName: true, currency: true, lastSyncAt: true, syncError: true } } },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ connections });
});

export const deleteConnection = h(async (req, res) => {
  const uid = userId(req);
  const conn = await prisma.metaConnection.findFirst({ where: { id: req.params.id, userId: uid } });
  if (!conn) throw new HttpError(404, 'Ligação não encontrada');
  await prisma.adAccount.updateMany({ where: { connectionId: conn.id }, data: { isConnected: false } });
  await prisma.metaConnection.delete({ where: { id: conn.id } });
  res.status(204).end();
});

export const remoteAccounts = h(async (req, res) => {
  const uid = userId(req);
  const remote = await listRemoteAccounts(uid, req.params.id);
  const imported = new Set((await prisma.adAccount.findMany({ where: { userId: uid, platform: 'META' }, select: { accountId: true } })).map((a) => a.accountId));
  res.json({
    accounts: remote.map((a: any) => ({
      id: a.id, name: a.name, currency: a.currency, timezone: a.timezone_name, active: a.account_status === 1, imported: imported.has(a.id),
    })),
  });
});

/** Importa as contas escolhidas e faz a primeira sincronização (últimos 7 dias). */
export const importAccounts = h(async (req, res) => {
  const uid = userId(req);
  const { accountIds } = parse(z.object({ accountIds: z.array(z.string().regex(/^act_\d+$/)).min(1).max(50) }), req.body);
  const remote = await listRemoteAccounts(uid, req.params.id);
  const byId = new Map(remote.map((a: any) => [a.id, a]));
  const results = [];
  for (const id of accountIds) {
    const a: any = byId.get(id);
    if (!a) throw new HttpError(400, `Conta ${id} não acessível com esta ligação`);
    const acc = await prisma.adAccount.upsert({
      where: { userId_platform_accountId: { userId: uid, platform: 'META', accountId: id } },
      create: { userId: uid, platform: 'META', accountId: id, accountName: a.name, currency: a.currency, timezone: a.timezone_name, connectionId: req.params.id, isConnected: true },
      update: { accountName: a.name, currency: a.currency, timezone: a.timezone_name, connectionId: req.params.id, isConnected: true },
    });
    try {
      results.push({ id: acc.id, name: acc.accountName, ...(await syncAccount(uid, acc.id, 7)) });
    } catch (e: any) {
      results.push({ id: acc.id, name: acc.accountName, error: e.message });
    }
  }
  res.status(201).json({ results });
});

export const syncOne = h(async (req, res) => {
  const days = Math.min(Math.max(Number(req.body?.days ?? 7) || 7, 1), 90);
  res.json(await syncAccount(userId(req), req.params.id, days));
});

/** Sincroniza todas as contas Meta do utilizador cuja última sincronização tem mais de `maxAgeMin` minutos. */
export const syncStale = h(async (req, res) => {
  const uid = userId(req);
  const maxAge = Number(req.query.maxAgeMin ?? 15) * 60000;
  const accounts = await prisma.adAccount.findMany({
    where: { userId: uid, platform: 'META', connectionId: { not: null }, isConnected: true },
    select: { id: true, lastSyncAt: true },
  });
  const stale = accounts.filter((a) => !a.lastSyncAt || Date.now() - a.lastSyncAt.getTime() > maxAge);
  const out = await Promise.allSettled(stale.map((a) => syncAccount(uid, a.id, 3)));
  res.json({ synced: out.filter((o) => o.status === 'fulfilled').length, failed: out.filter((o) => o.status === 'rejected').length, total: accounts.length });
});

/** Cron diário da Vercel: re-sincroniza os últimos 3 dias de todas as contas ligadas. */
export const cronSync = h(async (req, res) => {
  if (!process.env.CRON_SECRET || req.header('authorization') !== `Bearer ${process.env.CRON_SECRET}`) throw new HttpError(401, 'Não autorizado');
  const accounts = await prisma.adAccount.findMany({
    where: { platform: 'META', connectionId: { not: null }, isConnected: true, connection: { invalidAt: null } },
    select: { id: true, userId: true },
  });
  const out = await Promise.allSettled(accounts.map((a) => syncAccount(a.userId, a.id, 3)));
  res.json({ total: accounts.length, ok: out.filter((o) => o.status === 'fulfilled').length });
});
