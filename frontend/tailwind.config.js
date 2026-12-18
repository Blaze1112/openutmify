/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{html,js,svelte,ts}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#070b14', 900: '#0b1120', 800: '#111a2e', 700: '#1c2840', 600: '#2a3a58', 500: '#64748b', 400: '#94a3b8', 300: '#cbd5e1' },
        brand: { 600: '#2563eb', 500: '#3b82f6', 400: '#60a5fa' },
        success: '#22c55e',
        warning: '#eab308',
        danger: '#ef4444',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
