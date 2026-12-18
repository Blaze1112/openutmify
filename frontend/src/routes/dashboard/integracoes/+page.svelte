<script>
  import { Copy, Check, RotateCw } from 'lucide-svelte';
  import { user } from '$lib/user';
  import { api, saveSession, getToken } from '$lib/api';

  let copied = '';
  let msg = '';
  $: origin = typeof location !== 'undefined' ? location.origin : '';
  $: key = $user?.apiKey ?? '…';
  $: snippet = `<script async src="${origin}/api/pixel.js" data-key="${key}"><\/script>`;
  $: webhook = `${origin}/api/webhooks/sales/${key}`;
  $: trackJs = `// Opcional: eventos adicionais
openutm.track('Lead');
openutm.track('InitiateCheckout', { value: 97 });`;
  const payload = `{
  "order_id": "PED-1001",
  "status": "approved",          // approved | pending | refunded | chargeback | refused
  "amount": 97.00,               // valor pago pelo cliente
  "net_amount": 90.50,           // opcional: valor líquido após taxas
  "product": "Nome do produto",
  "payment_method": "pix",       // pix | credit_card | boleto | mpesa ...
  "utm_source": "facebook",
  "utm_campaign": "Minha Campanha|1234567890",
  "utm_medium": "cpc",
  "utm_content": "anuncio-01",
  "sck": "<visitante do pixel>"  // se não tiver UTMs, recupera-as pelo visitante
}`;

  async function copy(text, id) {
    await navigator.clipboard.writeText(text);
    copied = id; setTimeout(() => (copied = ''), 1500);
  }
  async function rotate() {
    if (!confirm('Gerar nova chave? O pixel e os webhooks actuais deixam de funcionar até actualizar.')) return;
    const { user: u } = await api('/auth/me/rotate-key', { method: 'POST' });
    user.set(u); saveSession(getToken(), u); msg = 'Nova chave gerada.';
  }
</script>

<svelte:head><title>Integrações · OpenUTM</title></svelte:head>

<div class="space-y-6 max-w-4xl">
  <div><h1 class="text-xl font-semibold">Integrações</h1><p class="text-sm text-ink-500">Dois passos para começar a ver de onde vêm as suas vendas.</p></div>

  <section class="card space-y-3">
    <div class="flex items-center gap-3"><span class="w-6 h-6 rounded-full bg-brand-600 text-white text-xs grid place-items-center">1</span><h2 class="font-semibold">Instale o pixel no seu site</h2></div>
    <p class="text-sm text-ink-400">Cole antes de <code>&lt;/head&gt;</code> em todas as páginas (landing page, página de vendas). O pixel guarda as UTMs do anúncio, regista visitas e passa as UTMs para os links do checkout.</p>
    <div class="relative"><code class="code pr-12">{snippet}</code>
      <button class="absolute top-2 right-2 btn-outline !p-1.5" on:click={() => copy(snippet, 'snip')} aria-label="Copiar">{#if copied === 'snip'}<Check class="w-4 h-4 text-success" />{:else}<Copy class="w-4 h-4" />{/if}</button></div>
    <code class="code">{trackJs}</code>
  </section>

  <section class="card space-y-3">
    <div class="flex items-center gap-3"><span class="w-6 h-6 rounded-full bg-brand-600 text-white text-xs grid place-items-center">2</span><h2 class="font-semibold">Ligue o webhook de vendas</h2></div>
    <p class="text-sm text-ink-400">Na sua plataforma de checkout, crie um webhook (POST, JSON) para este URL com os eventos de venda aprovada, pendente e reembolso. Reenvios com o mesmo <code>order_id</code> actualizam o estado do pedido.</p>
    <div class="relative"><code class="code pr-12">{webhook}</code>
      <button class="absolute top-2 right-2 btn-outline !p-1.5" on:click={() => copy(webhook, 'wh')} aria-label="Copiar">{#if copied === 'wh'}<Check class="w-4 h-4 text-success" />{:else}<Copy class="w-4 h-4" />{/if}</button></div>
    <details class="text-sm">
      <summary class="cursor-pointer text-ink-300">Formato do corpo (JSON)</summary>
      <code class="code mt-2">{payload}</code>
      <p class="text-xs text-ink-500 mt-2">Também reconhece nomes de campo comuns (ex.: <code>order_status</code>, <code>TrackingParameters</code>, <code>data.purchase.*</code>). Valores em cêntimos: envie <code>"amount_in_cents": true</code>.</p>
    </details>
  </section>

  <section class="card space-y-3">
    <h2 class="font-semibold">Nomeie as campanhas para atribuição automática</h2>
    <p class="text-sm text-ink-400">Use o <a href="/dashboard/gerador-utm" class="text-brand-400 hover:underline">Gerador de UTMs</a> e cole o resultado nos parâmetros de URL dos anúncios. Com a Meta ligada, campanhas, gastos e criativos são importados sozinhos; noutras redes, crie a campanha em <a href="/dashboard/campanhas" class="text-brand-400 hover:underline">Campanhas</a> com o mesmo nome ou ID e registe o gasto diário.</p>
  </section>

  <section class="card space-y-3">
    <div class="flex items-center justify-between">
      <div><h2 class="font-semibold">Chave de API</h2><p class="text-sm text-ink-400">Usada pelo pixel e pelo webhook. Trate-a como uma senha.</p></div>
      <button class="btn-outline" on:click={rotate}><RotateCw class="w-4 h-4" />Gerar nova</button>
    </div>
    <code class="code">{key}</code>
    {#if msg}<p class="text-sm text-success">{msg}</p>{/if}
  </section>

  <a href="/dashboard/integracoes/meta" class="card flex items-center gap-4 hover:border-brand-500/50 transition">
    <span class="w-10 h-10 rounded-lg bg-brand-600/20 grid place-items-center text-brand-400 font-bold">f</span>
    <div class="flex-1"><h2 class="font-semibold">Meta Ads (Facebook e Instagram)</h2>
      <p class="text-sm text-ink-400">Importar gastos e criativos, ligar e pausar campanhas e mudar orçamentos.</p></div>
    <span class="text-brand-400 text-sm">Configurar →</span>
  </a>
</div>
