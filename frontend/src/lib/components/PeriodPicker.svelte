<script>
  import { period, PRESETS } from '$lib/period';
</script>

<div class="flex flex-wrap items-center gap-2">
  <select bind:value={$period.preset} aria-label="Período">
    {#each PRESETS as p}<option value={p.id}>{p.label}</option>{/each}
  </select>
  {#if $period.preset === 'custom'}
    <input type="date" bind:value={$period.from} aria-label="Data inicial" />
    <span class="text-ink-500 text-sm">até</span>
    <input type="date" bind:value={$period.to} aria-label="Data final" />
  {/if}
</div>
