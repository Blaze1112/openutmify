<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { Menu } from 'lucide-svelte';
  import Sidebar from '$components/Sidebar.svelte';
  import { api, getToken, getStoredUser, saveSession } from '$lib/api';
  import { user } from '$lib/user';

  let ready = false;
  let menu = false;

  onMount(async () => {
    const token = getToken();
    if (!token) return goto('/');
    user.set(getStoredUser());
    ready = true;
    try {
      const { user: u } = await api('/auth/me');
      user.set(u);
      saveSession(token, u);
    } catch {}
  });

  $: initials = ($user?.name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
</script>

{#if ready}
  <Sidebar bind:open={menu} />
  <div class="lg:pl-60 min-h-screen flex flex-col">
    <header class="h-16 sticky top-0 z-20 bg-ink-950/80 backdrop-blur border-b border-white/[0.07] flex items-center justify-between px-4 lg:px-8">
      <button class="lg:hidden text-ink-300" on:click={() => (menu = true)} aria-label="Abrir menu"><Menu class="w-5 h-5" /></button>
      <div class="flex-1"></div>
      <a href="/dashboard/conta" class="flex items-center gap-3">
        <div class="text-right hidden sm:block">
          <p class="text-sm font-medium text-white">{$user?.name ?? ''}</p>
          <p class="text-xs text-ink-500">{$user?.email ?? ''}</p>
        </div>
        <div class="w-8 h-8 rounded-full bg-brand-600 grid place-items-center text-white text-xs font-semibold">{initials}</div>
      </a>
    </header>
    <main class="flex-1 p-4 lg:p-8 max-w-[1400px] w-full mx-auto">
      <slot />
    </main>
  </div>
{/if}
