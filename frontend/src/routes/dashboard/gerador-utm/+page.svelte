<script>
  import { Copy, Check } from 'lucide-svelte';

  let copied = '';
  async function copy(text, id) { await navigator.clipboard.writeText(text); copied = id; setTimeout(() => (copied = ''), 1500); }

  // --- Meta: parâmetros dinâmicos ---
  let source = 'FB';
  let withPlacement = true;
  let extras = [];
  const addExtra = () => (extras = [...extras, { k: '', v: '' }]);
  $: metaParams = [
    `utm_source=${encodeURIComponent(source.trim() || 'FB')}`,
    'utm_campaign={{campaign.name}}|{{campaign.id}}',
    'utm_medium={{adset.name}}|{{adset.id}}',
    'utm_content={{ad.name}}|{{ad.id}}',
    ...(withPlacement ? ['utm_term={{placement}}'] : []),
    ...extras.filter((e) => e.k.trim()).map((e) => `${encodeURIComponent(e.k.trim())}=${encodeURIComponent(e.v.trim())}`),
  ].join('&');

  // --- Link completo para testar / outras redes ---
  let base = '';
  let manual = { utm_source: '', utm_medium: '', utm_campaign: '', utm_content: '', utm_term: '' };
  $: validBase = (() => { try { return new URL(base).protocol.startsWith('http'); } catch { return false; } })();
  $: manualUrl = (() => {
    if (!validBase) return '';
    const u = new URL(base);
    for (const [k, v] of Object.entries(manual)) if (v.trim()) u.searchParams.set(k, v.trim());
    return u.toString();
  })();
  $: metaPreview = validBase ? `${base}${base.includes('?') ? '&' : '?'}${metaParams}` : '';
</script>

<svelte:head><title>Gerador de UTMs · OpenUTM</title></svelte:head>

<div class="space-y-6 max-w-4xl">
  <div>
    <h1 class="text-xl font-semibold">Gerador de UTMs</h1>
    <p class="text-sm text-ink-500">Configure uma vez e cada venda fica ligada à campanha, ao conjunto e ao criativo que a gerou.</p>
  </div>

  <section class="card space-y-4">
    <h2 class="font-semibold">Meta Ads: parâmetros de URL</h2>
    <div class="grid sm:grid-cols-2 gap-3">
      <div><label for="src">Origem (utm_source)</label><input id="src" bind:value={source} class="w-full" /></div>
      <div class="flex items-end"><label class="flex items-center gap-2 !mb-2 !text-sm cursor-pointer"><input type="checkbox" class="!p-0 w-4 h-4" bind:checked={withPlacement} />Incluir posicionamento (Feed, Stories, Reels…) em utm_term</label></div>
    </div>
    {#each extras as e, i}
      <div class="flex gap-2">
        <input bind:value={e.k} placeholder="parâmetro" class="w-40" aria-label="Nome do parâmetro" />
        <input bind:value={e.v} placeholder="valor" class="flex-1" aria-label="Valor do parâmetro" />
        <button class="btn-outline" on:click={() => (extras = extras.filter((_, j) => j !== i))} aria-label="Remover">×</button>
      </div>
    {/each}
    <button class="text-xs text-brand-400 hover:underline" on:click={addExtra}>+ parâmetro extra</button>

    <div class="relative"><code class="code pr-12 !whitespace-pre-wrap break-all">{metaParams}</code>
      <button class="absolute top-2 right-2 btn-outline !p-1.5" on:click={() => copy(metaParams, 'meta')} aria-label="Copiar">{#if copied === 'meta'}<Check class="w-4 h-4 text-success" />{:else}<Copy class="w-4 h-4" />{/if}</button></div>

    <ol class="text-sm text-ink-400 list-decimal pl-5 space-y-1">
      <li>No Gestor de Anúncios, abra o <b>anúncio</b> (não a campanha) e vá a <b>Destino → Rastreamento</b>.</li>
      <li>Cole o texto acima no campo <b>Parâmetros de URL</b>. Não altere o URL do site.</li>
      <li>Pode seleccionar vários anúncios de uma vez e colar em todos.</li>
      <li>Confirme que o <a href="/dashboard/integracoes" class="text-brand-400 hover:underline">pixel do OpenUTM</a> está na página e que o checkout recebe as UTMs.</li>
    </ol>
    <p class="text-xs text-ink-500">A Meta troca <code>&#123;&#123;campaign.id&#125;&#125;</code>, <code>&#123;&#123;adset.id&#125;&#125;</code> e <code>&#123;&#123;ad.id&#125;&#125;</code> pelos valores reais no clique. O OpenUTM usa os IDs para ligar a venda ao anúncio certo mesmo que mude o nome.</p>
  </section>

  <section class="card space-y-4">
    <h2 class="font-semibold">Link completo</h2>
    <div><label for="base">URL da página (landing page ou página de vendas)</label><input id="base" bind:value={base} class="w-full" placeholder="https://seusite.com/oferta" /></div>
    {#if base && !validBase}<p class="text-xs text-danger">URL inválido: inclua https://</p>{/if}

    {#if metaPreview}
      <div>
        <div class="text-xs text-ink-500 mb-1">Como fica com os parâmetros da Meta (para conferir):</div>
        <code class="code !whitespace-pre-wrap break-all">{metaPreview}</code>
      </div>
    {/if}

    <details class="text-sm">
      <summary class="cursor-pointer text-ink-300">Link manual para outras redes (Google, TikTok, Kwai, influenciadores…)</summary>
      <div class="grid sm:grid-cols-2 gap-3 mt-3">
        {#each Object.keys(manual) as k}
          <div><label for={k}>{k}</label><input id={k} bind:value={manual[k]} class="w-full" /></div>
        {/each}
      </div>
      {#if manualUrl}
        <div class="relative mt-3"><code class="code pr-12 !whitespace-pre-wrap break-all">{manualUrl}</code>
          <button class="absolute top-2 right-2 btn-outline !p-1.5" on:click={() => copy(manualUrl, 'man')} aria-label="Copiar">{#if copied === 'man'}<Check class="w-4 h-4 text-success" />{:else}<Copy class="w-4 h-4" />{/if}</button></div>
      {/if}
    </details>
  </section>
</div>
