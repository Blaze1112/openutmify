<script>
  import { Plus, Trash2, Download } from 'lucide-svelte';
  import Modal from '$components/Modal.svelte';
  import Empty from '$components/Empty.svelte';
  import PeriodPicker from '$components/PeriodPicker.svelte';
  import { api, money, dt } from '$lib/api';
  import { range } from '$lib/period';
  import { toCsv } from '$lib/csv';

  const STATUS = { APROVADA: 'bg-success/15 text-success', PENDENTE: 'bg-warning/15 text-warning', REEMBOLSADA: 'bg-ink-600 text-ink-300', CHARGEBACK: 'bg-danger/15 text-danger', RECUSADA: 'bg-ink-700 text-ink-400' };
  let sales = [], total = 0, error = '', loading = false;
  let f = { saleType: '', search: '' };
  let modal = false, formError = '';
  let form = { product: '', amount: '', paymentMethod: 'PIX', status: 'approved', utm_source: '', utm_campaign: '' };

  async function load() {
    loading = true; error = '';
    try { ({ sales, total } = await api('/sales', { query: { ...$range, ...f, limit: 200 } })); }
    catch (e) { error = e.message; }
    finally { loading = false; }
  }
  $: $range, f, load();

  async function save() {
    formError = '';
    try {
      await api('/sales', { method: 'POST', body: { ...form, utm_source: form.utm_source || undefined, utm_campaign: form.utm_campaign || undefined } });
      modal = false; form = { ...form, product: '', amount: '' }; load();
    } catch (e) { formError = e.message; }
  }
  async function del(s) {
    if (!confirm('Apagar este pedido?')) return;
    await api(`/sales/${s.id}`, { method: 'DELETE' }).catch((e) => (error = e.message));
    load();
  }
</script>

<svelte:head><title>Pedidos · OpenUTM</title></svelte:head>

<div class="space-y-6">
  <div class="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
    <div><h1 class="text-xl font-semibold">Pedidos</h1><p class="text-sm text-ink-500">{total} pedido(s) no período. Chegam pelo webhook ou podem ser adicionados à mão.</p></div>
    <div class="flex flex-wrap gap-2">
      <PeriodPicker />
      <select bind:value={f.saleType} aria-label="Estado"><option value="">Todos os estados</option>{#each Object.keys(STATUS) as s}<option>{s}</option>{/each}</select>
      <input placeholder="Pedido ou produto…" bind:value={f.search} class="w-44" />
      <button class="btn-outline" disabled={!sales.length} on:click={() => toCsv('pedidos.csv', sales.map((s) => ({ ...s, campanha: s.campaign?.name })), ['createdAt', 'orderId', 'product', 'saleType', 'paymentMethod', 'amount', 'revenue', 'utmSource', 'utmMedium', 'utmCampaign', 'utmContent', 'campanha'])}><Download class="w-4 h-4" />CSV</button>
      <button class="btn-primary" on:click={() => { formError = ''; modal = true; }}><Plus class="w-4 h-4" />Venda manual</button>
    </div>
  </div>
  {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}
  <div class="card !p-0 overflow-x-auto">
    {#if sales.length}
      <table class="table">
        <thead><tr><th>Data</th><th>Pedido</th><th>Produto</th><th>Estado</th><th>Pagamento</th><th class="text-right">Valor</th><th class="text-right">Líquido</th><th>Fonte</th><th>Campanha</th><th></th></tr></thead>
        <tbody>
          {#each sales as s (s.id)}
            <tr>
              <td>{dt(s.createdAt)}</td>
              <td class="text-ink-400 text-xs font-mono max-w-[140px] truncate" title={s.orderId}>{s.orderId}</td>
              <td class="text-white max-w-[220px] truncate" title={s.product}>{s.product}</td>
              <td><span class="badge {STATUS[s.saleType] || 'bg-ink-700'}">{s.saleType}</span></td>
              <td>{s.paymentMethod}</td>
              <td class="text-right">{money(s.amount)}</td>
              <td class="text-right">{money(s.revenue)}</td>
              <td>{s.utmSource || '—'}</td>
              <td class="max-w-[220px] truncate" title={s.utmCampaign}>
                {#if s.campaign}<span class="text-white">{s.campaign.name}</span>{:else}<span class="text-ink-500">{s.utmCampaign || 'não atribuída'}</span>{/if}
              </td>
              <td><button class="p-1.5 text-ink-500 hover:text-danger" on:click={() => del(s)} aria-label="Apagar"><Trash2 class="w-4 h-4" /></button></td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else}<Empty text={loading ? 'A carregar…' : 'Nenhum pedido neste período.'} />{/if}
  </div>
</div>

<Modal bind:open={modal} title="Venda manual">
  <form on:submit|preventDefault={save} class="space-y-3">
    {#if formError}<p class="text-danger text-sm">{formError}</p>{/if}
    <div><label for="p">Produto</label><input id="p" bind:value={form.product} required class="w-full" /></div>
    <div class="grid grid-cols-2 gap-3">
      <div><label for="a">Valor</label><input id="a" type="number" step="0.01" min="0" bind:value={form.amount} required class="w-full" /></div>
      <div><label for="m">Pagamento</label><select id="m" bind:value={form.paymentMethod} class="w-full"><option>PIX</option><option value="credit_card">Cartão</option><option value="boleto">Boleto</option><option value="mpesa">M-Pesa</option><option value="outros">Outro</option></select></div>
    </div>
    <div><label for="s">Estado</label><select id="s" bind:value={form.status} class="w-full"><option value="approved">Aprovada</option><option value="pending">Pendente</option><option value="refunded">Reembolsada</option></select></div>
    <div class="grid grid-cols-2 gap-3">
      <div><label for="us">utm_source</label><input id="us" bind:value={form.utm_source} class="w-full" placeholder="facebook" /></div>
      <div><label for="uc">utm_campaign</label><input id="uc" bind:value={form.utm_campaign} class="w-full" /></div>
    </div>
    <button class="btn-primary w-full">Guardar</button>
  </form>
</Modal>
