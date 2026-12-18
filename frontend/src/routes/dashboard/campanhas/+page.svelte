<script>
  import { Plus, RefreshCw, Trash2, DollarSign } from 'lucide-svelte';
  import Modal from '$components/Modal.svelte';
  import Empty from '$components/Empty.svelte';
  import PeriodPicker from '$components/PeriodPicker.svelte';
  import { api, money, int, pct } from '$lib/api';
  import { range } from '$lib/period';

  const PLATFORMS = ['META', 'GOOGLE', 'TIKTOK', 'KWAI', 'TABOOLA', 'OUTRO'];
  let accounts = [];
  let campaigns = [];
  let f = { platform: '', status: '', search: '' };
  let loading = false;
  let error = '';

  let accModal = false, campModal = false, spendModal = false;
  let accForm = { platform: 'META', accountName: '', accountId: '' };
  let campForm = { adAccountId: '', name: '', externalId: '', budget: '' };
  let spendForm = { id: '', name: '', date: new Date().toISOString().slice(0, 10), spend: '', impressions: '', clicks: '' };
  let formError = '';

  async function loadAccounts() { accounts = (await api('/campaigns/accounts')).accounts; }
  async function load() {
    loading = true; error = '';
    try {
      campaigns = (await api('/campaigns', { query: { ...$range, ...f } })).campaigns;
    } catch (e) { error = e.message; }
    finally { loading = false; }
  }
  loadAccounts().catch((e) => (error = e.message));
  $: $range, f, load();

  async function toggle(c) {
    const status = c.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try { await api(`/campaigns/${c.id}/status`, { method: 'PATCH', body: { status } }); c.status = status; campaigns = campaigns; }
    catch (e) { error = e.message; }
  }
  async function remove(c) {
    if (!confirm(`Arquivar a campanha "${c.name}"?`)) return;
    await api(`/campaigns/${c.id}/status`, { method: 'PATCH', body: { status: 'DELETED' } }).catch((e) => (error = e.message));
    load();
  }
  async function submit(fn) {
    formError = '';
    try { await fn(); } catch (e) { formError = e.message; }
  }
  const saveAccount = () => submit(async () => {
    await api('/campaigns/accounts', { method: 'POST', body: accForm });
    accModal = false; accForm = { platform: 'META', accountName: '', accountId: '' }; await loadAccounts();
  });
  const delAccount = async (a) => {
    if (!confirm(`Remover a conta "${a.accountName}" e todas as suas campanhas?`)) return;
    await api(`/campaigns/accounts/${a.id}`, { method: 'DELETE' }).catch((e) => (error = e.message));
    loadAccounts(); load();
  };
  const saveCampaign = () => submit(async () => {
    const body = { ...campForm, budget: campForm.budget === '' ? undefined : campForm.budget, externalId: campForm.externalId || undefined };
    await api('/campaigns', { method: 'POST', body });
    campModal = false; campForm = { adAccountId: '', name: '', externalId: '', budget: '' }; load(); loadAccounts();
  });
  const openSpend = (c) => { spendForm = { ...spendForm, id: c.id, name: c.name, spend: '', impressions: '', clicks: '' }; formError = ''; spendModal = true; };
  const saveSpend = () => submit(async () => {
    const { id, name, ...body } = spendForm;
    await api(`/campaigns/${id}/metrics`, { method: 'PUT', body: { ...body, impressions: body.impressions || 0, clicks: body.clicks || 0 } });
    spendModal = false; load();
  });
</script>

<svelte:head><title>Campanhas · OpenUTM</title></svelte:head>

<div class="space-y-6">
  <div class="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
    <div>
      <h1 class="text-xl font-semibold">Campanhas</h1>
      <p class="text-sm text-ink-500">Vendas atribuídas pelo <code>utm_campaign</code> (nome ou <code>Nome|ID</code>) e gastos por dia.</p>
    </div>
    <div class="flex flex-wrap gap-2">
      <PeriodPicker />
      <select bind:value={f.platform} aria-label="Plataforma"><option value="">Todas</option>{#each PLATFORMS as p}<option>{p}</option>{/each}</select>
      <select bind:value={f.status} aria-label="Estado"><option value="">Ativas e pausadas</option><option value="ACTIVE">Ativas</option><option value="PAUSED">Pausadas</option></select>
      <input placeholder="Procurar…" bind:value={f.search} class="w-40" />
      <button class="btn-outline" on:click={load} aria-label="Atualizar"><RefreshCw class="w-4 h-4 {loading ? 'animate-spin' : ''}" /></button>
      <button class="btn-primary" on:click={() => { formError = ''; campModal = true; }} disabled={!accounts.length}><Plus class="w-4 h-4" />Campanha</button>
    </div>
  </div>

  {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}

  <div class="card">
    <div class="flex items-center justify-between mb-3">
      <h2 class="text-sm font-semibold">Contas de anúncio</h2>
      <button class="btn-outline !py-1.5" on:click={() => { formError = ''; accModal = true; }}><Plus class="w-4 h-4" />Conta</button>
    </div>
    <div class="flex flex-wrap gap-2">
      {#each accounts as a}
        <div class="flex items-center gap-2 bg-ink-800 rounded-lg pl-3 pr-1 py-1 text-sm">
          <span class="badge bg-brand-600/20 text-brand-400">{a.platform}</span>
          <span class="text-white">{a.accountName}</span>
          <span class="text-ink-500 text-xs">{a._count.campaigns} camp.</span>
          <button class="p-1 text-ink-500 hover:text-danger" on:click={() => delAccount(a)} aria-label="Remover conta"><Trash2 class="w-3.5 h-3.5" /></button>
        </div>
      {:else}
        <p class="text-sm text-ink-500">Adicione uma conta de anúncio para registar campanhas e gastos.</p>
      {/each}
    </div>
  </div>

  <div class="card !p-0 overflow-x-auto">
    {#if campaigns.length}
      <table class="table">
        <thead><tr>
          <th>Estado</th><th>Campanha</th><th>Plataforma</th><th class="text-right">Orçamento</th><th class="text-right">Gastos</th>
          <th class="text-right">Vendas</th><th class="text-right">CPA</th><th class="text-right">Faturamento</th><th class="text-right">Lucro</th>
          <th class="text-right">ROAS</th><th class="text-right">CTR</th><th></th>
        </tr></thead>
        <tbody>
          {#each campaigns as c (c.id)}
            <tr>
              <td>
                <button class="relative w-10 h-5 rounded-full transition {c.status === 'ACTIVE' ? 'bg-success' : 'bg-ink-600'}" on:click={() => toggle(c)} aria-label="Ligar/desligar campanha">
                  <span class="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition {c.status === 'ACTIVE' ? 'translate-x-5' : ''}"></span>
                </button>
              </td>
              <td class="text-white max-w-[260px] truncate" title={c.name}>{c.name}{#if c.externalId}<span class="text-ink-500 text-xs"> · {c.externalId}</span>{/if}</td>
              <td><span class="badge bg-ink-700 text-ink-300">{c.platform}</span></td>
              <td class="text-right">{c.budget ? money(c.budget) : '—'}</td>
              <td class="text-right">{money(c.spend)}</td>
              <td class="text-right">{int(c.vendas)}</td>
              <td class="text-right">{c.cpa ? money(c.cpa) : '—'}</td>
              <td class="text-right">{money(c.faturamento)}</td>
              <td class="text-right {c.lucro > 0 ? 'text-success' : c.lucro < 0 ? 'text-danger' : ''}">{money(c.lucro)}</td>
              <td class="text-right">{c.roas ? c.roas.toFixed(2) : '—'}</td>
              <td class="text-right">{c.impressions ? pct(c.ctr) : '—'}</td>
              <td class="text-right">
                <button class="p-1.5 text-ink-400 hover:text-white" title="Registar gasto do dia" on:click={() => openSpend(c)}><DollarSign class="w-4 h-4" /></button>
                <button class="p-1.5 text-ink-400 hover:text-danger" title="Arquivar" on:click={() => remove(c)}><Trash2 class="w-4 h-4" /></button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else}
      <Empty text={loading ? 'A carregar…' : 'Nenhuma campanha encontrada.'} />
    {/if}
  </div>
</div>

<Modal bind:open={accModal} title="Nova conta de anúncio">
  <form on:submit|preventDefault={saveAccount} class="space-y-3">
    {#if formError}<p class="text-danger text-sm">{formError}</p>{/if}
    <div><label for="ap">Plataforma</label><select id="ap" bind:value={accForm.platform} class="w-full">{#each PLATFORMS as p}<option>{p}</option>{/each}</select></div>
    <div><label for="an">Nome</label><input id="an" bind:value={accForm.accountName} required class="w-full" placeholder="Ex.: BM Principal" /></div>
    <div><label for="ai">ID da conta (opcional)</label><input id="ai" bind:value={accForm.accountId} class="w-full" placeholder="act_123…" /></div>
    <button class="btn-primary w-full">Guardar</button>
  </form>
</Modal>

<Modal bind:open={campModal} title="Nova campanha">
  <form on:submit|preventDefault={saveCampaign} class="space-y-3">
    {#if formError}<p class="text-danger text-sm">{formError}</p>{/if}
    <div><label for="ca">Conta</label>
      <select id="ca" bind:value={campForm.adAccountId} required class="w-full">
        <option value="" disabled>Escolha…</option>
        {#each accounts as a}<option value={a.id}>{a.platform} · {a.accountName}</option>{/each}
      </select></div>
    <div><label for="cn">Nome (igual ao utm_campaign)</label><input id="cn" bind:value={campForm.name} required class="w-full" /></div>
    <div><label for="ce">ID na plataforma (opcional)</label><input id="ce" bind:value={campForm.externalId} class="w-full" placeholder="Usado em utm_campaign=Nome|ID" /></div>
    <div><label for="cb">Orçamento diário (opcional)</label><input id="cb" type="number" step="0.01" min="0" bind:value={campForm.budget} class="w-full" /></div>
    <button class="btn-primary w-full">Criar</button>
  </form>
</Modal>

<Modal bind:open={spendModal} title="Registar gasto · {spendForm.name}">
  <form on:submit|preventDefault={saveSpend} class="space-y-3">
    {#if formError}<p class="text-danger text-sm">{formError}</p>{/if}
    <div><label for="sd">Dia</label><input id="sd" type="date" bind:value={spendForm.date} required class="w-full" /></div>
    <div><label for="ss">Valor gasto</label><input id="ss" type="number" step="0.01" min="0" bind:value={spendForm.spend} required class="w-full" /></div>
    <div class="grid grid-cols-2 gap-3">
      <div><label for="si">Impressões</label><input id="si" type="number" min="0" bind:value={spendForm.impressions} class="w-full" /></div>
      <div><label for="sc">Cliques</label><input id="sc" type="number" min="0" bind:value={spendForm.clicks} class="w-full" /></div>
    </div>
    <p class="text-xs text-ink-500">Se já existir um registo para este dia, é substituído.</p>
    <button class="btn-primary w-full">Guardar</button>
  </form>
</Modal>
