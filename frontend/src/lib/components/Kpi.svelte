<script>
  export let label;
  export let value;
  export let hint = '';
  export let tone = '';
</script>

<div class="card">
  <p class="kpi-label">{label}</p>
  <p class="kpi-value" class:text-success={tone === 'good'} class:text-danger={tone === 'bad'}>{value}</p>
  {#if hint}<p class="text-xs text-ink-500 mt-1">{hint}</p>{/if}
</div>
