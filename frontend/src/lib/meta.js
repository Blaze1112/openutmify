/** Símbolo para o código de moeda da conta de anúncio. */
const SYMBOLS = { BRL: 'R$', USD: 'US$', EUR: '€', MZN: 'MT', AOA: 'Kz', GBP: '£', CVE: 'Esc', MXN: 'MX$' };
export const sym = (code) => (code ? SYMBOLS[code] ?? code : 'R$');

/** Estado efectivo da Meta → rótulo curto. */
const LABELS = {
  ACTIVE: ['Activa', 'bg-success/15 text-success'],
  PAUSED: ['Pausada', 'bg-ink-700 text-ink-300'],
  CAMPAIGN_PAUSED: ['Campanha pausada', 'bg-ink-700 text-ink-300'],
  ADSET_PAUSED: ['Conjunto pausado', 'bg-ink-700 text-ink-300'],
  IN_PROCESS: ['Em processamento', 'bg-warning/15 text-warning'],
  PENDING_REVIEW: ['Em revisão', 'bg-warning/15 text-warning'],
  WITH_ISSUES: ['Com problemas', 'bg-danger/15 text-danger'],
  DISAPPROVED: ['Reprovado', 'bg-danger/15 text-danger'],
  PENDING_BILLING_INFO: ['Falta pagamento', 'bg-danger/15 text-danger'],
  ARCHIVED: ['Arquivada', 'bg-ink-700 text-ink-500'],
  DELETED: ['Apagada', 'bg-ink-700 text-ink-500'],
};
export const statusLabel = (s) => LABELS[s] ?? [s ?? '—', 'bg-ink-700 text-ink-300'];

export const ago = (d) => {
  if (!d) return 'nunca';
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} d`;
};
