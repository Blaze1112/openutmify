import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { h, parse, userId, HttpError } from '../lib/http';
import { setMetaStatus, setMetaBudget } from '../services/meta.service';
import { controllable } from './campaign.controller';

const statusSchema = z.object({ status: z.enum(['ACTIVE', 'PAUSED']) });

const ownAdSet = async (uid: string, id: string) => {
  const s = await prisma.adSet.findFirst({ where: { id, campaign: { adAccount: { userId: uid } } }, include: { campaign: { include: { adAccount: true } } } });
  if (!s) throw new HttpError(404, 'Conjunto de anúncios não encontrado');
  return s;
};

export const updateAdSetStatus = h(async (req, res) => {
  const uid = userId(req);
  const { status } = parse(statusSchema, req.body);
  const s = await ownAdSet(uid, req.params.id);
  const acc = s.campaign.adAccount;
  if (controllable(acc, s.externalId)) await setMetaStatus(uid, acc.id, s.externalId!, status);
  res.json({ adSet: await prisma.adSet.update({ where: { id: s.id }, data: { status, ...(s.effectiveStatus ? { effectiveStatus: status } : {}) } }) });
});

export const updateAdSetBudget = h(async (req, res) => {
  const uid = userId(req);
  const { budget } = parse(z.object({ budget: z.coerce.number().positive('o orçamento tem de ser maior que zero') }), req.body);
  const s = await ownAdSet(uid, req.params.id);
  const acc = s.campaign.adAccount;
  if (controllable(acc, s.externalId)) {
    if (!s.budgetType) throw new HttpError(400, 'Este conjunto usa o orçamento da campanha (CBO). Altere o orçamento na campanha.');
    await setMetaBudget(uid, acc.id, s.externalId!, s.budgetType, budget);
  }
  res.json({ adSet: await prisma.adSet.update({ where: { id: s.id }, data: { budget } }) });
});

export const updateAdStatus = h(async (req, res) => {
  const uid = userId(req);
  const { status } = parse(statusSchema, req.body);
  const a = await prisma.ad.findFirst({ where: { id: req.params.id, adSet: { campaign: { adAccount: { userId: uid } } } }, include: { adSet: { include: { campaign: { include: { adAccount: true } } } } } });
  if (!a) throw new HttpError(404, 'Anúncio não encontrado');
  const acc = a.adSet.campaign.adAccount;
  if (controllable(acc, a.externalId)) await setMetaStatus(uid, acc.id, a.externalId!, status);
  res.json({ ad: await prisma.ad.update({ where: { id: a.id }, data: { status, ...(a.effectiveStatus ? { effectiveStatus: status } : {}) } }) });
});
