<script>
  import { page } from '$app/stores';
  import { LayoutDashboard, Megaphone, Share2, CalendarDays, ShoppingCart, Activity, Plug, UserCog, LogOut, X, Image, Link2 } from 'lucide-svelte';
  import { logout } from '$lib/api';
  export let open = false;

  const links = [
    { name: 'Resumo', icon: LayoutDashboard, href: '/dashboard/resumo' },
    { name: 'Campanhas', icon: Megaphone, href: '/dashboard/campanhas' },
    { name: 'Criativos', icon: Image, href: '/dashboard/criativos' },
    { name: 'UTMs', icon: Share2, href: '/dashboard/utms' },
    { name: 'Gerador de UTMs', icon: Link2, href: '/dashboard/gerador-utm' },
    { name: 'Relatório diário', icon: CalendarDays, href: '/dashboard/relatorios' },
    { name: 'Pedidos', icon: ShoppingCart, href: '/dashboard/pedidos' },
    { name: 'Eventos do pixel', icon: Activity, href: '/dashboard/eventos' },
    { name: 'Integrações', icon: Plug, href: '/dashboard/integracoes' },
    { name: 'Minha conta', icon: UserCog, href: '/dashboard/conta' },
  ];
</script>

<aside class="fixed inset-y-0 left-0 z-40 w-60 bg-ink-900 border-r border-white/[0.07] flex flex-col transition-transform lg:translate-x-0 {open ? 'translate-x-0' : '-translate-x-full'}">
  <div class="h-16 px-5 flex items-center justify-between">
    <a href="/dashboard/resumo" class="flex items-center gap-2">
      <span class="w-7 h-7 rounded-lg bg-brand-500 grid place-items-center">
        <svg viewBox="0 0 32 32" class="w-5 h-5"><path d="M9 20l5-6 4 4 5-7" stroke="white" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span>
      <span class="text-white font-semibold tracking-tight">OpenUTM</span>
    </a>
    <button class="lg:hidden text-ink-400" on:click={() => (open = false)} aria-label="Fechar menu"><X class="w-5 h-5" /></button>
  </div>
  <nav class="flex-1 px-3 space-y-0.5 overflow-y-auto">
    {#each links as l}
      <a href={l.href} class="nav-link" class:active={$page.url.pathname.startsWith(l.href)} on:click={() => (open = false)}>
        <svelte:component this={l.icon} class="w-4 h-4" />{l.name}
      </a>
    {/each}
  </nav>
  <div class="p-3 border-t border-white/[0.07]">
    <button class="nav-link w-full" on:click={logout}><LogOut class="w-4 h-4" />Sair</button>
  </div>
</aside>
{#if open}<button class="fixed inset-0 bg-black/50 z-30 lg:hidden" on:click={() => (open = false)} aria-label="Fechar menu"></button>{/if}
