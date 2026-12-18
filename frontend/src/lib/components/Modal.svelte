<script>
  import { X } from 'lucide-svelte';
  import { createEventDispatcher } from 'svelte';
  export let open = false;
  const dispatch = createEventDispatcher();
  const close = () => { open = false; dispatch('close'); };
  export let title = '';
</script>

{#if open}
  <div class="fixed inset-0 z-50 grid place-items-center p-4">
    <button class="absolute inset-0 bg-black/60" on:click={close} aria-label="Fechar"></button>
    <div class="relative card w-full max-w-md shadow-2xl" role="dialog" aria-modal="true" aria-label={title}>
      <div class="flex items-center justify-between mb-4">
        <h2 class="font-semibold">{title}</h2>
        <button class="text-ink-400 hover:text-white" on:click={close} aria-label="Fechar"><X class="w-4 h-4" /></button>
      </div>
      <slot />
    </div>
  </div>
{/if}
