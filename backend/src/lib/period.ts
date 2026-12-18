import { Request } from 'express';

/**
 * Lê o intervalo de datas do pedido.
 * O frontend envia `start` e `end` em ISO (já calculados no fuso do navegador).
 * Sem parâmetros: últimas 24h a partir da meia-noite UTC de hoje.
 */
export const getPeriod = (req: Request): { start: Date; end: Date } => {
  const { start, end } = req.query as Record<string, string | undefined>;
  const now = new Date();
  let s = start ? new Date(start) : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let e = end ? new Date(end) : now;
  if (isNaN(s.getTime())) s = new Date(now.getTime() - 24 * 3600 * 1000);
  if (isNaN(e.getTime())) e = now;
  if (s > e) [s, e] = [e, s];
  return { start: s, end: e };
};

export const num = (v: unknown): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export const round2 = (n: number) => Math.round(n * 100) / 100;
