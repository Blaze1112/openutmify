import { writable, derived } from 'svelte/store';

export const PRESETS = [
  { id: 'today', label: 'Hoje' },
  { id: 'yesterday', label: 'Ontem' },
  { id: '7d', label: 'Últimos 7 dias' },
  { id: '30d', label: 'Últimos 30 dias' },
  { id: 'month', label: 'Este mês' },
  { id: 'custom', label: 'Personalizado' },
];

const iso = (d) => d.toISOString().slice(0, 10);
export const period = writable({ preset: 'today', from: iso(new Date()), to: iso(new Date()) });

/** Converte o período escolhido em {start, end, tz} no fuso do navegador. */
export const range = derived(period, ($p) => {
  const now = new Date();
  const sod = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const eod = (d) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };
  let s = sod(now), e = eod(now);
  if ($p.preset === 'yesterday') { s.setDate(s.getDate() - 1); e = eod(s); }
  else if ($p.preset === '7d') s.setDate(s.getDate() - 6);
  else if ($p.preset === '30d') s.setDate(s.getDate() - 29);
  else if ($p.preset === 'month') s.setDate(1);
  else if ($p.preset === 'custom') { s = sod(new Date(`${$p.from}T00:00`)); e = eod(new Date(`${$p.to}T00:00`)); }
  return { start: s.toISOString(), end: e.toISOString(), tz: String(-now.getTimezoneOffset()) };
});
