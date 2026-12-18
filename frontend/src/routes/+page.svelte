<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { Eye, EyeOff } from 'lucide-svelte';
  import AuthCard from '$components/AuthCard.svelte';
  import { api, saveSession, getToken } from '$lib/api';

  let email = '';
  let password = '';
  let show = false;
  let loading = false;
  let error = '';

  onMount(() => { if (getToken()) goto('/dashboard/resumo'); });

  async function submit() {
    loading = true; error = '';
    try {
      const data = await api('/auth/login', { method: 'POST', body: { email, password } });
      saveSession(data.token, data.user);
      goto('/dashboard/resumo');
    } catch (e) { error = e.message; }
    finally { loading = false; }
  }
</script>

<svelte:head><title>Entrar · OpenUTM</title></svelte:head>

<AuthCard title="Bem-vindo de volta" subtitle="Entre com o seu e-mail e senha.">
  <form on:submit|preventDefault={submit} class="space-y-4">
    {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}
    <div>
      <label for="email">E-mail</label>
      <input id="email" type="email" bind:value={email} required autocomplete="email" class="w-full" placeholder="voce@empresa.com" />
    </div>
    <div>
      <label for="password">Senha</label>
      <div class="relative">
        {#if show}
          <input id="password" type="text" bind:value={password} required class="w-full pr-10" />
        {:else}
          <input id="password" type="password" bind:value={password} required autocomplete="current-password" class="w-full pr-10" />
        {/if}
        <button type="button" class="absolute right-3 top-2.5 text-ink-500 hover:text-white" on:click={() => (show = !show)} aria-label="Mostrar senha">
          {#if show}<EyeOff class="w-4 h-4" />{:else}<Eye class="w-4 h-4" />{/if}
        </button>
      </div>
    </div>
    <button type="submit" disabled={loading} class="btn-primary w-full">{loading ? 'A entrar…' : 'Entrar'}</button>
  </form>
  <p slot="footer" class="text-center text-sm text-ink-400 mt-5">
    Ainda não tem conta? <a href="/registar" class="text-brand-400 hover:underline">Criar conta</a>
  </p>
</AuthCard>
