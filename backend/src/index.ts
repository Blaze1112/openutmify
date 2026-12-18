import 'dotenv/config';
import app from './app';

const PORT = Number(process.env.PORT) || 3333;

// Na Vercel a app é exportada e executada como função; localmente abre a porta.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 OpenUTM API na porta ${PORT}  ·  health: http://localhost:${PORT}/health`);
  });
}

export default app;
