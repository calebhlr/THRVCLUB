import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig(async () => ({
  plugins: [
    cloudflareTest({
      config: true,
      miniflare: {
        bindings: { TEST_MIGRATIONS: await readD1Migrations('./migrations'), AUTH_SECRET: 'segredo-usado-apenas-nos-testes' },
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
}));
