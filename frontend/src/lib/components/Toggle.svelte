<script>
  import { createEventDispatcher } from 'svelte';
  export let on = false;
  export let busy = false;
  export let label = 'Ligar/pausar';
  const dispatch = createEventDispatcher();
</script>

<button class="relative w-10 h-5 rounded-full transition shrink-0 {on ? 'bg-success' : 'bg-ink-600'} {busy ? 'opacity-50 cursor-wait' : ''}"
  disabled={busy} on:click|stopPropagation={() => dispatch('toggle')} aria-label={label} aria-pressed={on}>
  <span class="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition {on ? 'translate-x-5' : ''}"></span>
</button>
