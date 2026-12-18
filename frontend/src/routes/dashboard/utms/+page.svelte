<script>
  import { Download } from 'lucide-svelte';
  import Empty from '$components/Empty.svelte';
  import PeriodPicker from '$components/PeriodPicker.svelte';
  import { api, money, int } from '$lib/api';
  import { range } from '$lib/period';
  import { toCsv } from '$lib/csv';

  const GROUPS = [['utm_campaign', 'Campanha'], ['utm_source', 'Fonte'], ['utm_medium', 'Meio'], ['utm_content', 'Conteúdo (anúncio)'], ['utm_term', 'Termo / público'], ['product', 'Produto'], ['payment', 'Pagamento']];
  let groupBy = 'utm_campaign';
  let rows = [];
  let loading = false;
  let error = '';

  async function load() {
    loading = true; error = '';
    try { rows = (await api('/utms/report', { query: { ...$range, groupBy } })).resultados; }
    catch (e) { error = e.message; }
    finally { loading = false; }
  }
  $: $range, groupBy, load();

  const exportCsv = () => toCsv(`utms-${groupBy}.csv`, rows, ['chave', 'vendas', 'aprovadas', 'pendentes', 'reembolsadas', 'faturamento', 'custos', 'lucro', 'ticketMedio']);
</script>

<svelte:head><title>UTMs · OpenUTM</title></svelte:head>

<div class="space-y-6">
  <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
    <div><h1 class="text-xl font-semibold">Relatório de UTMs</h1><p class="text-sm text-ink-500">Vendas agrupadas pelos parâmetros de rastreio.</p></div>
    <div class="flex flex-wrap gap-2">
      <PeriodPicker />
      <select bind:value={groupBy} aria-label="Agrupar por">{#each GROUPS as [k, l]}<option value={k}>{l}</option>{/each}</select>
      <button class="btn-outline" on:click={exportCsv} disabled={!rows.length}><Download class="w-4 h-4" />CSV</button>
    </div>
  </div>
  {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}
  <div class="card !p-0 overflow-x-auto">
    {#if rows.length}
      <table class="table">
        <thead><tr><th>{GROUPS.find((g) => g[0] === groupBy)[1]}</th><th class="text-right">Aprovadas</th><th class="text-right">Pendentes</th><th class="text-right">Reembolsos</th><th class="text-right">Faturamento</th><th class="text-right">Lucro bruto</th><th class="text-right">Ticket médio</th></tr></thead>
        <tbody>
          {#each rows as r}
            <tr>
              <td class="text-white max-w-[360px] truncate" title={r.chave}>{r.chave}</td>
              <td class="text-right">{int(r.aprovadas)}</td><td class="text-right">{int(r.pendentes)}</td><td class="text-right">{int(r.reembolsadas)}</td>
              <td class="text-right">{money(r.faturamento)}</td><td class="text-right">{money(r.lucro)}</td><td class="text-right">{money(r.ticketMedio)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else}<Empty text={loading ? 'A carregar…' : 'Sem vendas neste período.'} />{/if}
  </div>
</div>
