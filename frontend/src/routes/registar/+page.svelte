<script>
  import { goto } from '$app/navigation';
  import AuthCard from '$components/AuthCard.svelte';
  import { api, saveSession } from '$lib/api';

  let name = '';
  let email = '';
  let password = '';
  let loading = false;
  let error = '';

  async function submit() {
    loading = true; error = '';
    try {
      const data = await api('/auth/register', { method: 'POST', body: { name, email, password } });
      saveSession(data.token, data.user);
      goto('/dashboard/integracoes');
    } catch (e) { error = e.message; }
    finally { loading = false; }
  }
</script>

<svelte:head><title>Criar conta · OpenUTM</title></svelte:head>

<AuthCard title="Criar conta" subtitle="Comece a medir de onde vêm as suas vendas.">
  <form on:submit|preventDefault={submit} class="space-y-4">
    {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}
    <div><label for="name">Nome</label><input id="name" bind:value={name} required minlength="2" class="w-full" /></div>
    <div><label for="email">E-mail</label><input id="email" type="email" bind:value={email} required autocomplete="email" class="w-full" /></div>
    <div>
      <label for="password">Senha</label>
      <input id="password" type="password" bind:value={password} required minlength="8" autocomplete="new-password" class="w-full" />
      <p class="text-xs text-ink-500 mt-1">Mínimo 8 caracteres.</p>
    </div>
    <button type="submit" disabled={loading} class="btn-primary w-full">{loading ? 'A criar…' : 'Criar conta'}</button>
  </form>
  <p slot="footer" class="text-center text-sm text-ink-400 mt-5">
    Já tem conta? <a href="/" class="text-brand-400 hover:underline">Entrar</a>
  </p>
</AuthCard>
