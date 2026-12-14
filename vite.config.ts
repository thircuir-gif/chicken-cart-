import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/chicken-cart-/',
  build: { chunkSizeWarningLimit: 1500 },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
