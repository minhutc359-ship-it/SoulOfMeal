import config from './playwright.config.mjs';

export default {
  ...config,
  testMatch: '**/*.preview.mjs',
  use: { ...config.use, baseURL: 'http://127.0.0.1:4274' },
  webServer: {
    command: 'npm run preview -- --port 4274',
    url: 'http://127.0.0.1:4274',
    reuseExistingServer: !process.env.CI,
  },
};
