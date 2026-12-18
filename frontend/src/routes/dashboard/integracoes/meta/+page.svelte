<script>
  import { page } from '$app/stores';
  import { Facebook, KeyRound, Trash2, RefreshCw, Check, AlertTriangle } from 'lucide-svelte';
  import Modal from '$components/Modal.svelte';
  import { api, dt } from '$lib/api';
  import { ago } from '$lib/meta';

  let cfg = null;
  let connections = [];
  let error = $page.url.searchParams.get('erro') || '';
  let notice = $page.url.searchParams.get('ok') ? 'Conta do Facebook ligada. Escolha as contas de anúncio a importar.' : '';
  let tokenModal = false, token = '', busy = false;
  let picker = null; // { connection, accounts, selected }

  async function load() {
    try {
      [cfg, { connections }] = await Promise.all([api('/meta/config'), api('/meta/connections')]);
      if (notice && connections.length && !picker) openPicker(connections[connections.length - 1]);
    } catch (e) { error = e.message; }
  }
  load();

  async function oauth() {
    error = '';
    try { location.href = (await api('/meta/oauth/url')).url; } catch (e) { error = e.message; }
  }
  async function saveToken() {
    busy = true; error = '';
    try {
      const { connection } = await api('/meta/token', { method: 'POST', body: { accessToken: token.trim() } });
      tokenModal = false; token = ''; await load(); openPicker(connection);
    } catch (e) { error = e.message; } finally { busy = false; }
  }
  async function openPicker(connection) {
    error = '';
    picker = { connection, accounts: null, selected: {} };
    try {
      const { accounts } = await api(`/meta/connections/${connection.id}/adaccounts`);
      picker = { ...picker, accounts, selected: Object.fromEntries(accounts.filter((a) => !a.imported && a.active).map((a) => [a.id, true])) };
    } catch (e) { error = e.message; picker = null; }
  }
  async function importSelected() {
    const accountIds = Object.keys(picker.selected).filter((k) => picker.selected[k]);
    if (!accountIds.length) return;
    busy = true; error = '';
    try {
      const { results } = await api(`/meta/connections/${picker.connection.id}/import`, { method: 'POST', body: { accountIds } });
      const failed = results.filter((r) => r.error);
      notice = `${results.length - failed.length} conta(s) importada(s): ${results.filter((r) => !r.error).reduce((x, r) => x + r.campaigns, 0)} campanhas e ${results.filter((r) => !r.error).reduce((x, r) => x + r.ads, 0)} anúncios.`;
      if (failed.length) error = failed.map((f) => `${f.name}: ${f.error}`).join(' · ');
      picker = null; await load();
    } catch (e) { error = e.message; } finally { busy = false; }
  }
  async function remove(c) {
    if (!confirm(`Desligar "${c.fbUserName}"? As campanhas importadas ficam, mas deixam de sincronizar.`)) return;
    await api(`/meta/connections/${c.id}`, { method: 'DELETE' }).catch((e) => (error = e.message));
    load();
  }
</script>

<svelte:head><title>Meta Ads · OpenUTM</title></svelte:head>

<div class="space-y-6 max-w-4xl">
  <div>
    <a href="/dashboard/integracoes" class="text-xs text-ink-500 hover:text-white">← Integrações</a>
    <h1 class="text-xl font-semibold mt-1">Meta Ads (Facebook e Instagram)</h1>
    <p class="text-sm text-ink-500">Importa gastos, campanhas, conjuntos e criativos, e permite ligar, pausar e mudar orçamentos sem sair do OpenUTM.</p>
  </div>

  {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}
  {#if notice}<div class="p-3 rounded-lg bg-success/10 border border-success/20 text-success text-sm">{notice}</div>{/if}
  {#if cfg && !cfg.encryption}
    <div class="p-3 rounded-lg bg-warning/10 border border-warning/20 text-warning text-sm flex gap-2"><AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />O servidor ainda não tem a chave de encriptação (ENCRYPTION_KEY). Não é possível guardar ligações.</div>
  {/if}

  <section class="card space-y-4">
    <h2 class="font-semibold">Ligar uma conta</h2>
    <div class="grid md:grid-cols-2 gap-3">
      <div class="rounded-lg border border-white/10 p-4 space-y-2">
        <div class="flex items-center gap-2 text-white font-medium"><Facebook class="w-4 h-4 text-brand-400" />Entrar com o Facebook</div>
        <p class="text-xs text-ink-400">O mais simples: autoriza o OpenUTM a ler e gerir os seus anúncios. O acesso dura cerca de 60 dias; depois basta voltar a ligar.</p>
        <button class="btn-primary w-full" on:click={oauth} disabled={!cfg?.oauth}>Continuar com o Facebook</button>
        {#if cfg && !cfg.oauth}<p class="text-xs text-warning">Disponível quando o administrador configurar a app da Meta no servidor. Até lá, use o token ao lado.</p>{/if}
      </div>
      <div class="rounded-lg border border-white/10 p-4 space-y-2">
        <div class="flex items-center gap-2 text-white font-medium"><KeyRound class="w-4 h-4 text-brand-400" />Token de utilizador do sistema</div>
        <p class="text-xs text-ink-400">Para quem usa o Gestor de Negócios: um token que não expira. Crie-o em Definições do negócio → Utilizadores do sistema, com <code>ads_read</code> e <code>ads_management</code>.</p>
        <button class="btn-outline w-full" on:click={() => (tokenModal = true)}>Colar token</button>
      </div>
    </div>
  </section>

  <section class="card space-y-3">
    <h2 class="font-semibold">Ligações</h2>
    {#each connections as c (c.id)}
      <div class="rounded-lg border border-white/[0.07] p-3 space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <Facebook class="w-4 h-4 text-brand-400" />
          <span class="text-white font-medium">{c.fbUserName}</span>
          <span class="badge bg-ink-700 text-ink-300">{c.source === 'TOKEN' ? 'Token do sistema' : 'Login Facebook'}</span>
          {#if c.invalidAt}<span class="badge bg-danger/15 text-danger">Expirada: volte a ligar</span>
          {:else if c.expiresAt}<span class="text-xs text-ink-500">válida até {dt(c.expiresAt)}</span>{/if}
          <span class="ml-auto flex gap-2">
            <button class="btn-outline !py-1 text-xs" on:click={() => openPicker(c)}><RefreshCw class="w-3.5 h-3.5" />Contas de anúncio</button>
            <button class="btn-danger !py-1 text-xs" on:click={() => remove(c)}><Trash2 class="w-3.5 h-3.5" /></button>
          </span>
        </div>
        {#if c.adAccounts.length}
          <ul class="text-sm space-y-1">
            {#each c.adAccounts as a}
              <li class="flex flex-wrap gap-2 items-center"><Check class="w-3.5 h-3.5 text-success" /><span class="text-ink-200">{a.accountName}</span><span class="text-ink-500 text-xs">{a.accountId} · {a.currency ?? ''} · sinc. {ago(a.lastSyncAt)}</span>
                {#if a.syncError}<span class="text-danger text-xs">{a.syncError}</span>{/if}</li>
            {/each}
          </ul>
        {:else}<p class="text-xs text-ink-500">Nenhuma conta de anúncio importada.</p>{/if}
      </div>
    {:else}
      <p class="text-sm text-ink-500">Ainda não ligou nenhuma conta.</p>
    {/each}
  </section>

  <section class="card space-y-2">
    <h2 class="font-semibold">Para as vendas aparecerem por anúncio</h2>
    <p class="text-sm text-ink-400">Use o <a href="/dashboard/gerador-utm" class="text-brand-400 hover:underline">Gerador de UTMs</a> e cole o resultado no campo <b>Parâmetros de URL</b> de cada anúncio. Assim cada venda fica ligada à campanha, ao conjunto e ao criativo certos.</p>
  </section>
</div>

<Modal bind:open={tokenModal} title="Colar token de acesso">
  <form on:submit|preventDefault={saveToken} class="space-y-3">
    <textarea bind:value={token} rows="4" class="w-full font-mono text-xs" placeholder="EAAB…" required></textarea>
    <p class="text-xs text-ink-500">O token é guardado encriptado e nunca é mostrado de novo.</p>
    <button class="btn-primary w-full" disabled={busy}>{busy ? 'A verificar…' : 'Ligar'}</button>
  </form>
</Modal>

<Modal open={Boolean(picker)} on:close={() => (picker = null)} title="Contas de anúncio · {picker?.connection.fbUserName ?? ''}">
  {#if picker}
    {#if !picker.accounts}
      <p class="text-sm text-ink-500">A obter contas da Meta…</p>
    {:else if !picker.accounts.length}
      <p class="text-sm text-ink-500">Este utilizador não tem acesso a nenhuma conta de anúncio.</p>
    {:else}
      <div class="space-y-1 max-h-72 overflow-y-auto">
        {#each picker.accounts as a}
          <label class="flex items-center gap-3 px-2 py-2 rounded hover:bg-white/5 !text-sm !mb-0 cursor-pointer">
            <input type="checkbox" class="!p-0 w-4 h-4" bind:checked={picker.selected[a.id]} />
            <span class="flex-1"><span class="text-white">{a.name}</span><span class="block text-xs text-ink-500">{a.id} · {a.currency} · {a.timezone}{a.active ? '' : ' · inactiva'}{a.imported ? ' · já importada' : ''}</span></span>
          </label>
        {/each}
      </div>
      <button class="btn-primary w-full mt-3" on:click={importSelected} disabled={busy}>{busy ? 'A importar (pode demorar)…' : 'Importar e sincronizar'}</button>
    {/if}
  {/if}
</Modal>
