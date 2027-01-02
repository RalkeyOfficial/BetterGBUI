import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  test: {
    setupFiles: ['tests/unit/offline.ts'],
    include: ['tests/unit/**/*.test.ts'],
    environment: 'happy-dom',
    environmentOptions: { happyDOM: { url: 'https://gamebanana.com/', settings: { handleDisabledFileLoadingAsSuccess: true } } },
  },
});
