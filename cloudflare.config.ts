import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'thrvclub',
    entrypoint: 'worker/index.ts',
    compatibilityDate: '2026-12-17',
    observability: { enabled: true, traces: { enabled: true } },
    assets: { notFoundHandling: 'single-page-application', runWorkerFirst: ['/api/*'] },
    env: {
      // Troque o id pelo que "npx cf d1 create --name thrvclub" mostrar.
      DB: bindings.d1({ name: 'thrvclub', id: 'af8af103-89b9-4911-92d9-b1d054d44cef' }),
      AUTH_SECRET: bindings.secret(),
      LOGIN_LIMIT: bindings.rateLimit({ namespace: '1001', simple: { limit: 10, period: 60 } }),
      // Link do botão "Quero participar" na página inicial (ex.: https://wa.me/55...). Vazio esconde o botão.
      CONTACT_URL: bindings.text('https://wa.me/5527997161942'),
    },
  },
});
