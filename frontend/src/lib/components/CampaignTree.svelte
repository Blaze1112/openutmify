<script>
  /** Conjuntos e anúncios de uma campanha (carregados ao expandir). */
  import { createEventDispatcher } from 'svelte';
  import { Pencil } from 'lucide-svelte';
  import Toggle from './Toggle.svelte';
  import { api, money, int } from '$lib/api';
  import { sym, statusLabel } from '$lib/meta';
  import { range } from '$lib/period';

  export let campaignId;
  const dispatch = createEventDispatcher();
  let data = null;
  let error = '';
  let busy = {};

  async function load() {
    error = '';
    try { data = await api(`/campaigns/${campaignId}/adsets`, { query: $range }); }
    catch (e) { error = e.message; }
  }
  $: $range, load();
  $: cur = sym(data?.campaign.currency);

  async function setStatus(kind, item) {
    const status = item.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    busy = { ...busy, [item.id]: true };
    try {
      await api(`/${kind}/${item.id}/status`, { method: 'PATCH', body: { status } });
      item.status = status; if (item.effectiveStatus) item.effectiveStatus = status; data = data;
    } catch (e) { error = e.message; }
    finally { busy = { ...busy, [item.id]: false }; }
  }
</script>

<div class="bg-ink-950/60 px-4 py-3 space-y-3">
  {#if error}<p class="text-danger text-sm">{error}</p>{/if}
  {#if !data}
    <p class="text-sm text-ink-500">A carregar conjuntos…</p>
  {:else if !data.adSets.length}
    <p class="text-sm text-ink-500">Sem conjuntos de anúncios. {data.campaign.canControl ? 'Sincronize a conta para os importar.' : 'Só as campanhas importadas da Meta mostram conjuntos e anúncios.'}</p>
  {:else}
    {#each data.adSets as s (s.id)}
      <div class="rounded-lg border border-white/[0.06]">
        <div class="flex flex-wrap items-center gap-3 px-3 py-2 bg-ink-900/70 text-sm">
          {#if s.canControl}<Toggle on={s.status === 'ACTIVE'} busy={busy[s.id]} label="Ligar/pausar conjunto" on:toggle={() => setStatus('adsets', s)} />{/if}
          <span class="text-white font-medium truncate max-w-[280px]" title={s.name}>{s.name}</span>
          {#if s.effectiveStatus}<span class="badge {statusLabel(s.effectiveStatus)[1]}">{statusLabel(s.effectiveStatus)[0]}</span>{/if}
          <span class="text-ink-500 text-xs">
            {#if s.budget}
              Orçamento {s.budgetType === 'LIFETIME' ? 'total' : 'diário'} {money(s.budget, cur)}
              {#if s.canControl}<button class="ml-1 text-brand-400 hover:underline" on:click={() => dispatch('budget', { kind: 'adsets', item: s, currency: data.campaign.currency, reload: load })}><Pencil class="w-3 h-3 inline" /></button>{/if}
            {:else}Orçamento da campanha{/if}
          </span>
          <span class="ml-auto flex gap-4 text-xs tabular-nums">
            <span>Gasto <b class="text-white">{money(s.spend, cur)}</b></span>
            <span>Vendas <b class="text-white">{int(s.vendas)}</b></span>
            <span>ROAS <b class="text-white">{s.roas ? s.roas.toFixed(2) : '—'}</b></span>
            <span class={s.lucro > 0 ? 'text-success' : s.lucro < 0 ? 'text-danger' : ''}>Lucro <b>{money(s.lucro, cur)}</b></span>
          </span>
        </div>
        {#each s.ads as a (a.id)}
          <div class="flex flex-wrap items-center gap-3 px-3 py-2 border-t border-white/[0.04] text-sm">
            {#if a.canControl}<Toggle on={a.status === 'ACTIVE'} busy={busy[a.id]} label="Ligar/pausar anúncio" on:toggle={() => setStatus('ads', a)} />{/if}
            {#if a.thumbnailUrl}<img src={a.thumbnailUrl} alt="" class="w-9 h-9 rounded object-cover bg-ink-800" loading="lazy" referrerpolicy="no-referrer" />{:else}<span class="w-9 h-9 rounded bg-ink-800"></span>{/if}
            <span class="truncate max-w-[260px]" title={a.name}>{a.name}</span>
            {#if a.effectiveStatus}<span class="badge {statusLabel(a.effectiveStatus)[1]}">{statusLabel(a.effectiveStatus)[0]}</span>{/if}
            <span class="ml-auto flex gap-4 text-xs tabular-nums">
              <span>Gasto <b class="text-white">{money(a.spend, cur)}</b></span>
              <span>Vendas <b class="text-white">{int(a.vendas)}</b></span>
              <span>CPA <b class="text-white">{a.cpa ? money(a.cpa, cur) : '—'}</b></span>
              <span class={a.lucro > 0 ? 'text-success' : a.lucro < 0 ? 'text-danger' : ''}>Lucro <b>{money(a.lucro, cur)}</b></span>
            </span>
          </div>
        {/each}
      </div>
    {/each}
  {/if}
</div>
