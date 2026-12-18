<script>
  import { RefreshCw } from 'lucide-svelte';
  import Kpi from '$components/Kpi.svelte';
  import Bars from '$components/Bars.svelte';
  import Empty from '$components/Empty.svelte';
  import PeriodPicker from '$components/PeriodPicker.svelte';
  import { api, money, int, pct } from '$lib/api';
  import { range } from '$lib/period';

  let s = null;
  let hours = [];
  let filters = { produtos: [], fontes: [], contas: [] };
  let f = { platform: '', product: '', source: '', accountId: '' };
  let loading = false;
  let error = '';
  let metric = 'faturamento';

  api('/dashboard/filters').then((r) => (filters = r)).catch(() => {});

  async function load() {
    loading = true; error = '';
    const query = { ...$range, ...f };
    try {
      const [sum, h] = await Promise.all([
        api('/dashboard/summary', { query }),
        api('/dashboard/profit-by-hour', { query }),
      ]);
      s = sum; hours = h.data;
    } catch (e) { error = e.message; }
    finally { loading = false; }
  }
  $: $range, f, load();

  const top = (obj) => Object.entries(obj || {}).sort((a, b) => b[1].revenue - a[1].revenue);
  $: chart = hours.map((h) => ({ label: h.hora.slice(0, 2), title: h.hora, value: h[metric] }));
</script>

<svelte:head><title>Resumo · OpenUTM</title></svelte:head>

<div class="space-y-6">
  <div class="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
    <div>
      <h1 class="text-xl font-semibold">Resumo</h1>
      <p class="text-sm text-ink-500">{s ? `Atualizado ${new Date(s.atualizadoEm).toLocaleTimeString('pt-BR')}` : 'A carregar…'}</p>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <PeriodPicker />
      <select bind:value={f.platform} aria-label="Plataforma">
        <option value="">Todas as plataformas</option>
        {#each ['META', 'GOOGLE', 'TIKTOK', 'KWAI', 'TABOOLA', 'OUTRO'] as p}<option value={p}>{p}</option>{/each}
      </select>
      <select bind:value={f.accountId} aria-label="Conta">
        <option value="">Todas as contas</option>
        {#each filters.contas as c}<option value={c.id}>{c.accountName}</option>{/each}
      </select>
      <select bind:value={f.product} aria-label="Produto">
        <option value="">Todos os produtos</option>
        {#each filters.produtos as p}<option value={p}>{p}</option>{/each}
      </select>
      <select bind:value={f.source} aria-label="Fonte">
        <option value="">Todas as fontes</option>
        {#each filters.fontes as p}<option value={p}>{p}</option>{/each}
      </select>
      <button class="btn-outline" on:click={load} disabled={loading} aria-label="Atualizar"><RefreshCw class="w-4 h-4 {loading ? 'animate-spin' : ''}" /></button>
    </div>
  </div>

  {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}

  {#if s}
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Kpi label="Faturamento líquido" value={money(s.faturamentoLiquido)} hint="Bruto {money(s.faturamentoBruto)}" />
      <Kpi label="Gastos com anúncios" value={money(s.custoAnuncios)} />
      <Kpi label="Lucro" value={money(s.lucro)} tone={s.lucro > 0 ? 'good' : s.lucro < 0 ? 'bad' : ''} hint="Margem {pct(s.margem)}" />
      <Kpi label="ROAS" value={s.roas ? s.roas.toFixed(2) : '—'} />
      <Kpi label="Vendas aprovadas" value={int(s.totalVendas)} hint="Ticket médio {money(s.ticketMedio)}" />
      <Kpi label="CPA" value={s.cpa ? money(s.cpa) : '—'} />
      <Kpi label="Vendas pendentes" value={int(s.pendentes.count)} hint={money(s.pendentes.valor)} />
      <Kpi label="Reembolsos" value={int(s.reembolsos.count)} hint="Taxa {pct(s.taxaReembolso)} · chargebacks {s.chargebacks.count}" />
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card lg:col-span-2">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 class="text-sm font-semibold">Vendas por horário</h2>
          <div class="flex gap-1 bg-ink-800 rounded-lg p-1">
            {#each [['faturamento', 'Faturamento'], ['lucro', 'Lucro bruto'], ['vendas', 'Nº vendas']] as [k, l]}
              <button class="px-2.5 py-1 rounded text-xs {metric === k ? 'bg-ink-600 text-white' : 'text-ink-400 hover:text-white'}" on:click={() => (metric = k)}>{l}</button>
            {/each}
          </div>
        </div>
        {#if hours.some((h) => h.vendas)}
          <Bars data={chart} format={(v) => (metric === 'vendas' ? int(v) : money(v))} />
        {:else}
          <Empty text="Sem vendas aprovadas neste período." />
        {/if}
      </div>

      <div class="card">
        <h2 class="text-sm font-semibold mb-4">Por forma de pagamento</h2>
        {#each top(s.vendasPorPagamento) as [k, v]}
          <div class="flex justify-between py-1.5 text-sm"><span>{k}</span><span class="text-white tabular-nums">{money(v.revenue)} <span class="text-ink-500">({v.count})</span></span></div>
        {:else}<Empty />{/each}
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {#each [['Por produto', s.vendasPorProduto], ['Por fonte (utm_source)', s.vendasPorFonte]] as [title, obj]}
        <div class="card">
          <h2 class="text-sm font-semibold mb-4">{title}</h2>
          {#each top(obj).slice(0, 8) as [k, v]}
            {@const share = s.faturamentoLiquido ? (v.revenue / s.faturamentoLiquido) * 100 : 0}
            <div class="py-1.5">
              <div class="flex justify-between text-sm"><span class="truncate pr-4">{k}</span><span class="text-white tabular-nums">{money(v.revenue)} <span class="text-ink-500">({v.count})</span></span></div>
              <div class="h-1.5 bg-ink-800 rounded mt-1"><div class="h-full bg-brand-500 rounded" style="width:{share}%"></div></div>
            </div>
          {:else}<Empty />{/each}
        </div>
      {/each}
    </div>

    {#if !s.totalVendas && !s.pendentes.count && !s.custoAnuncios}
      <div class="card border-brand-500/30 bg-brand-600/5">
        <h2 class="text-sm font-semibold">Ainda sem dados?</h2>
        <p class="text-sm text-ink-400 mt-1">Instale o pixel no seu site e ligue o webhook da sua plataforma de checkout em <a class="text-brand-400 hover:underline" href="/dashboard/integracoes">Integrações</a>.</p>
      </div>
    {/if}
  {/if}
</div>
