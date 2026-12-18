<script>
  export let title;
  export let subtitle = '';
</script>

<div class="min-h-screen grid place-items-center px-4 bg-ink-950">
  <div class="w-full max-w-sm">
    <div class="flex items-center justify-center gap-2 mb-8">
      <span class="w-9 h-9 rounded-lg bg-brand-500 grid place-items-center">
        <svg viewBox="0 0 32 32" class="w-6 h-6"><path d="M9 20l5-6 4 4 5-7" stroke="white" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span>
      <span class="text-white text-xl font-semibold tracking-tight">OpenUTM</span>
    </div>
    <div class="card p-6">
      <h1 class="text-lg font-semibold">{title}</h1>
      {#if subtitle}<p class="text-sm text-ink-400 mt-1 mb-5">{subtitle}</p>{/if}
      <slot />
    </div>
    <slot name="footer" />
  </div>
</div>
