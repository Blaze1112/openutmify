<script>
  /** Gráfico de barras simples (sem dependências). */
  export let data = [];      // [{ label, value }]
  export let format = (v) => v;
  $: max = Math.max(1, ...data.map((d) => Math.abs(d.value)));
</script>

<div class="flex items-end gap-[3px] h-48">
  {#each data as d}
    <div class="flex-1 h-full flex flex-col justify-end items-center group relative">
      <div class="w-full rounded-t transition-all {d.value < 0 ? 'bg-danger/70' : 'bg-brand-500/80 group-hover:bg-brand-400'}"
           style="height: {Math.max(d.value ? 3 : 1, (Math.abs(d.value) / max) * 100)}%"></div>
      <span class="text-[10px] text-ink-500 mt-1">{d.label}</span>
      <div class="absolute bottom-full mb-1 hidden group-hover:block bg-ink-700 text-white text-xs px-2 py-1 rounded whitespace-nowrap z-10">
        {d.title || d.label}: {format(d.value)}
      </div>
    </div>
  {/each}
</div>
