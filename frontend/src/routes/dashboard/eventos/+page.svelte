<script>
  import { RefreshCw } from 'lucide-svelte';
  import Empty from '$components/Empty.svelte';
  import Kpi from '$components/Kpi.svelte';
  import PeriodPicker from '$components/PeriodPicker.svelte';
  import { api, int, dt } from '$lib/api';
  import { range } from '$lib/period';

  let funnel = null, events = [], total = 0, error = '', loading = false;
  let eventName = '';

  async function load() {
    loading = true; error = '';
    try {
      const [fu, ev] = await Promise.all([
        api('/events/funnel', { query: $range }),
        api('/events', { query: { ...$range, eventName, limit: 100 } }),
      ]);
      funnel = fu; ({ events, total } = ev);
    } catch (e) { error = e.message; }
    finally { loading = false; }
  }
  $: $range, eventName, load();
  $: maxF = Math.max(1, ...(funnel?.funil.map((f) => f.quantidade) ?? [1]));
  const path = (u) => { try { const x = new URL(u); return x.host + x.pathname; } catch { return u || '—'; } };
</script>

<svelte:head><title>Eventos · OpenUTM</title></svelte:head>

<div class="space-y-6">
  <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
    <div><h1 class="text-xl font-semibold">Eventos do pixel</h1><p class="text-sm text-ink-500">O que o pixel recebeu dos seus sites.</p></div>
    <div class="flex gap-2"><PeriodPicker /><button class="btn-outline" on:click={load} aria-label="Atualizar"><RefreshCw class="w-4 h-4 {loading ? 'animate-spin' : ''}" /></button></div>
  </div>
  {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}
  {#if funnel}
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Kpi label="Eventos" value={int(funnel.totalEventos)} />
      <Kpi label="Visitantes únicos" value={int(funnel.visitantesUnicos)} />
      <Kpi label="Com clique de anúncio" value={int(funnel.comCliqueDeAnuncio)} hint="fbclid, gclid ou ttclid presente" />
    </div>
    <div class="card">
      <h2 class="text-sm font-semibold mb-4">Funil</h2>
      {#each funnel.funil as f}
        <button class="w-full text-left py-1.5 group" on:click={() => (eventName = eventName === f.evento ? '' : f.evento)}>
          <div class="flex justify-between text-sm"><span class={eventName === f.evento ? 'text-brand-400' : 'text-white'}>{f.evento}</span><span class="tabular-nums">{int(f.quantidade)}</span></div>
          <div class="h-2 bg-ink-800 rounded mt-1"><div class="h-full rounded bg-brand-500 group-hover:bg-brand-400" style="width:{(f.quantidade / maxF) * 100}%"></div></div>
        </button>
      {:else}<Empty>Nenhum evento ainda. Instale o pixel em <a class="text-brand-400 hover:underline" href="/dashboard/integracoes">Integrações</a>.</Empty>{/each}
    </div>
  {/if}
  <div class="card !p-0 overflow-x-auto">
    <div class="px-5 pt-4 pb-2 text-sm font-semibold text-white">Últimos eventos {eventName ? `· ${eventName}` : ''} <span class="text-ink-500 font-normal">({total})</span></div>
    {#if events.length}
      <table class="table">
        <thead><tr><th>Data</th><th>Evento</th><th>Página</th><th>utm_source</th><th>utm_campaign</th><th>Clique</th><th>Visitante</th></tr></thead>
        <tbody>
          {#each events as e (e.id)}
            <tr>
              <td>{dt(e.createdAt)}</td><td class="text-white">{e.eventName}</td>
              <td class="max-w-[260px] truncate" title={e.data?.url}>{path(e.data?.url)}</td>
              <td>{e.data?.utm?.utm_source || '—'}</td>
              <td class="max-w-[200px] truncate">{e.data?.utm?.utm_campaign || '—'}</td>
              <td>{e.hasAdClick ? '✓' : ''}</td>
              <td class="font-mono text-xs text-ink-500">{(e.data?.visitorId || '').slice(0, 8)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else}<Empty />{/if}
  </div>
</div>
