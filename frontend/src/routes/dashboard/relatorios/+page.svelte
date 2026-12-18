<script>
  import { Download } from 'lucide-svelte';
  import Empty from '$components/Empty.svelte';
  import Kpi from '$components/Kpi.svelte';
  import PeriodPicker from '$components/PeriodPicker.svelte';
  import { api, money, int } from '$lib/api';
  import { range, period } from '$lib/period';
  import { toCsv } from '$lib/csv';

  let data = null;
  let error = '';
  if ($period.preset === 'today') period.update((p) => ({ ...p, preset: '7d' }));

  async function load() {
    error = '';
    try { data = await api('/reports/daily', { query: $range }); } catch (e) { error = e.message; }
  }
  $: $range, load();
</script>

<svelte:head><title>Relatório diário · OpenUTM</title></svelte:head>

<div class="space-y-6">
  <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
    <div><h1 class="text-xl font-semibold">Relatório diário</h1><p class="text-sm text-ink-500">Gastos (registados em Campanhas) contra vendas aprovadas, dia a dia.</p></div>
    <div class="flex gap-2">
      <PeriodPicker />
      <button class="btn-outline" disabled={!data?.dias.length} on:click={() => toCsv('relatorio-diario.csv', data.dias, ['data', 'vendas', 'pendentes', 'reembolsos', 'gastos', 'faturamento', 'custos', 'lucro', 'roas', 'cpa'])}><Download class="w-4 h-4" />CSV</button>
    </div>
  </div>
  {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}
  {#if data}
    <div class="grid grid-cols-2 lg:grid-cols-5 gap-4">
      <Kpi label="Vendas" value={int(data.totais.vendas)} />
      <Kpi label="Gastos" value={money(data.totais.gastos)} />
      <Kpi label="Faturamento" value={money(data.totais.faturamento)} />
      <Kpi label="Lucro" value={money(data.totais.lucro)} tone={data.totais.lucro > 0 ? 'good' : data.totais.lucro < 0 ? 'bad' : ''} />
      <Kpi label="ROAS" value={data.totais.roas ? data.totais.roas.toFixed(2) : '—'} />
    </div>
    <div class="card !p-0 overflow-x-auto">
      {#if data.dias.length}
        <table class="table">
          <thead><tr><th>Dia</th><th class="text-right">Vendas</th><th class="text-right">Pendentes</th><th class="text-right">Reembolsos</th><th class="text-right">Gastos</th><th class="text-right">Faturamento</th><th class="text-right">Lucro</th><th class="text-right">ROAS</th><th class="text-right">CPA</th></tr></thead>
          <tbody>
            {#each data.dias as d}
              <tr>
                <td class="text-white">{new Date(d.data + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</td>
                <td class="text-right">{int(d.vendas)}</td><td class="text-right">{int(d.pendentes)}</td><td class="text-right">{int(d.reembolsos)}</td>
                <td class="text-right">{money(d.gastos)}</td><td class="text-right">{money(d.faturamento)}</td>
                <td class="text-right {d.lucro > 0 ? 'text-success' : d.lucro < 0 ? 'text-danger' : ''}">{money(d.lucro)}</td>
                <td class="text-right">{d.roas ? d.roas.toFixed(2) : '—'}</td><td class="text-right">{d.cpa ? money(d.cpa) : '—'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {:else}<Empty />{/if}
    </div>
  {/if}
</div>
