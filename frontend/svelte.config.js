import adapter from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({ runtime: 'nodejs22.x', regions: ['fra1'] }),
    alias: { $components: 'src/lib/components' },
    // A sessão usa token JWT no header (não cookies), por isso a verificação de origem não protege nada
    // e bloquearia o pixel, que envia eventos text/plain a partir dos sites dos clientes.
    csrf: { checkOrigin: false },
  },
};

export default config;
