<script>
  import { user } from '$lib/user';
  import { api, saveSession, getToken, logout } from '$lib/api';

  let name = $user?.name ?? '';
  let currentPassword = '', newPassword = '';
  let msg = '', error = '';
  $: if (!name && $user?.name) name = $user.name;

  async function save(body) {
    msg = ''; error = '';
    try {
      const { user: u } = await api('/auth/me', { method: 'PATCH', body });
      user.set(u); saveSession(getToken(), u);
      msg = 'Guardado.'; currentPassword = ''; newPassword = '';
    } catch (e) { error = e.message; }
  }
</script>

<svelte:head><title>Minha conta · OpenUTM</title></svelte:head>

<div class="space-y-6 max-w-xl">
  <h1 class="text-xl font-semibold">Minha conta</h1>
  {#if msg}<div class="p-3 rounded-lg bg-success/10 border border-success/20 text-success text-sm">{msg}</div>{/if}
  {#if error}<div class="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">{error}</div>{/if}

  <form class="card space-y-3" on:submit|preventDefault={() => save({ name })}>
    <h2 class="font-semibold">Perfil</h2>
    <div><label for="n">Nome</label><input id="n" bind:value={name} required minlength="2" class="w-full" /></div>
    <div><label for="e">E-mail</label><input id="e" value={$user?.email ?? ''} disabled class="w-full opacity-60" /></div>
    <button class="btn-primary">Guardar</button>
  </form>

  <form class="card space-y-3" on:submit|preventDefault={() => save({ currentPassword, newPassword })}>
    <h2 class="font-semibold">Alterar senha</h2>
    <div><label for="c">Senha atual</label><input id="c" type="password" bind:value={currentPassword} required autocomplete="current-password" class="w-full" /></div>
    <div><label for="w">Nova senha</label><input id="w" type="password" bind:value={newPassword} required minlength="8" autocomplete="new-password" class="w-full" /></div>
    <button class="btn-primary">Alterar senha</button>
  </form>

  <button class="btn-danger" on:click={logout}>Terminar sessão</button>
</div>
