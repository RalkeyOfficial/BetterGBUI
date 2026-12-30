import { defineConfig } from 'wxt';

const { protocol, hostname } = new URL(process.env.WXT_ORIGIN ?? 'https://gamebanana.com');

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  manifest: ({ browser }) => ({
    name: 'BetterGBUI',
    description: 'GameBanana, if it were modern',
    web_accessible_resources: [{ resources: ['fonts/*'], matches: [`${protocol}//${hostname}/*`] }],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: { id: 'bettergbui@bettergbui.local', data_collection_permissions: { required: ['none'] } },
      },
    }),
  }),
});
