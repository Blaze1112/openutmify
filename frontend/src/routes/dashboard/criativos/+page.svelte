<script>
  import { RefreshCw, ExternalLink, Trophy } from 'lucide-svelte';
  import PeriodPicker from '$components/PeriodPicker.svelte';
  import Empty from '$components/Empty.svelte';
  import { api, money, int, pct } from '$lib/api';
  import { range } from '$lib/period';
  import { statusLabel } from '$lib/meta';

  let rows = [];
  let loading = false, error = '';
  let sort = 'faturamento';
  let view = 'cards';

  async function load() {
    loading = true; error = '';
    try { rows = (await api('/creatives', { query: $range })).criativos; }
    catch (e) { error = e.message; } finally { loading = false; }
  }
  $: $range, load();
  $: sorted = [...rows].sort((a, b) => (sort === 'cpa' ? (a.cpa || Infinity) - (b.cpa || Infinity) : b[sort] - a[sort]));
  $: best = rows.filter((r) => r.vendas > 0).sort((a, b) => b.lucro - a.lucro)[0];
</script>

<svelte:head><title>Criativos · OpenUTM</title></svelte:head>

<div class="space-y-6">
  <div class="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
    <div>
      <h1 class="text-xl font-semibold">Criativos</h1>
      <p class="text-sm text-ink-500">Que anúncio está a vender: gasto da Meta cruzado com as vendas atribuídas pelo <code>utm_content</code>.</p>
    </div>
    <div class="flex flex-wrap gap-2">
      <PeriodPicker />
      <select bind:value={sort} aria-label="Ordenar">
        <option value="faturamento">Mais faturamento</option><option value="lucro">Mais lucro</option>
        <option value="vendas">Mais vendas</option><option value="roas">Maior ROAS</option>
        <option value="cpa">Menor CPA</option><option value="spend">Mais gasto</option>
      </select>
      <select bind:value={view} aria-label="Vista"><option value="cards">Cartões</option><option value="table">Tabela</option></select>
      <button class="btn-outline" on:click={load} aria-label="Atualizar"><RefreshCw class="w-4 h-4 {loading ? 'animate-spin' : ''}" /></button>
    </div>
  </div>

  {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}

  {#if best}
    <div class="card flex items-center gap-4 !py-3">
      <Trophy class="w-5 h-5 text-warning" />
      <div class="text-sm"><span class="text-ink-400">Criativo com mais lucro no período:</span> <b class="text-white">{best.name}</b>
        <span class="text-ink-400">· {int(best.vendas)} vendas · lucro</span> <b class="text-success">{money(best.lucro)}</b></div>
    </div>
  {/if}

  {#if !sorted.length}
    <div class="card"><Empty text={loading ? 'A carregar…' : 'Sem dados. Ligue a Meta em Integrações e use o Gerador de UTMs nos anúncios para ver as vendas por criativo.'} /></div>
  {:else if view === 'cards'}
    <div class="grid sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
      {#each sorted as r (r.id)}
        <div class="card !p-0 overflow-hidden flex flex-col">
          <div class="aspect-video bg-ink-800 relative">
            {#if r.thumbnailUrl}<img src={r.thumbnailUrl} alt={r.name} class="w-full h-full object-cover" loading="lazy" referrerpolicy="no-referrer" />
            {:else}<div class="w-full h-full grid place-items-center text-ink-600 text-xs">{r.origem === 'UTM' ? 'Só UTM (sem dados da Meta)' : 'Sem pré-visualização'}</div>{/if}
            {#if r.status}<span class="absolute top-2 left-2 badge {statusLabel(r.status)[1]}">{statusLabel(r.status)[0]}</span>{/if}
            {#if r.previewUrl}<a href={r.previewUrl} target="_blank" rel="noopener noreferrer" class="absolute top-2 right-2 btn-outline !p-1.5 bg-ink-900/80" title="Ver anúncio"><ExternalLink class="w-3.5 h-3.5" /></a>{/if}
          </div>
          <div class="p-4 space-y-3 flex-1 flex flex-col">
            <div>
              <div class="text-white font-medium truncate" title={r.name}>{r.name}</div>
              {#if r.campanha}<div class="text-xs text-ink-500 truncate" title="{r.campanha} › {r.conjunto}">{r.campanha} › {r.conjunto}</div>{/if}
            </div>
            <div class="grid grid-cols-3 gap-2 text-xs mt-auto">
              <div><div class="text-ink-500">Gasto</div><div class="text-white tabular-nums">{money(r.spend)}</div></div>
              <div><div class="text-ink-500">Vendas</div><div class="text-white tabular-nums">{int(r.vendas)}{#if r.pendentes}<span class="text-warning"> +{r.pendentes}</span>{/if}</div></div>
              <div><div class="text-ink-500">Faturamento</div><div class="text-white tabular-nums">{money(r.faturamento)}</div></div>
              <div><div class="text-ink-500">CPA</div><div class="text-white tabular-nums">{r.cpa ? money(r.cpa) : '—'}</div></div>
              <div><div class="text-ink-500">ROAS</div><div class="text-white tabular-nums">{r.roas ? r.roas.toFixed(2) : '—'}</div></div>
              <div><div class="text-ink-500">Lucro</div><div class="tabular-nums {r.lucro > 0 ? 'text-success' : r.lucro < 0 ? 'text-danger' : 'text-white'}">{money(r.lucro)}</div></div>
            </div>
          </div>
        </div>
      {/each}
    </div>
  {:else}
    <div class="card !p-0 overflow-x-auto">
      <table class="table">
        <thead><tr><th>Criativo</th><th>Campanha</th><th class="text-right">Gasto</th><th class="text-right">Impr.</th><th class="text-right">CTR</th><th class="text-right">Vendas</th><th class="text-right">CPA</th><th class="text-right">Faturamento</th><th class="text-right">Lucro</th><th class="text-right">ROAS</th></tr></thead>
        <tbody>
          {#each sorted as r (r.id)}
            <tr>
              <td class="max-w-[280px]"><div class="flex items-center gap-2">{#if r.thumbnailUrl}<img src={r.thumbnailUrl} alt="" class="w-8 h-8 rounded object-cover" loading="lazy" referrerpolicy="no-referrer" />{/if}<span class="truncate text-white" title={r.name}>{r.name}</span></div></td>
              <td class="max-w-[200px] truncate text-ink-400" title={r.campanha ?? ''}>{r.campanha ?? '—'}</td>
              <td class="text-right">{money(r.spend)}</td><td class="text-right">{int(r.impressions)}</td><td class="text-right">{r.impressions ? pct(r.ctr) : '—'}</td>
              <td class="text-right">{int(r.vendas)}</td><td class="text-right">{r.cpa ? money(r.cpa) : '—'}</td><td class="text-right">{money(r.faturamento)}</td>
              <td class="text-right {r.lucro > 0 ? 'text-success' : r.lucro < 0 ? 'text-danger' : ''}">{money(r.lucro)}</td><td class="text-right">{r.roas ? r.roas.toFixed(2) : '—'}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
