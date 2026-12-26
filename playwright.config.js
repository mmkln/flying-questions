import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/visual',
  fullyParallel: true,
  workers: 3,
  timeout: 45000,
  use: { baseURL: 'http://127.0.0.1:5187', locale: 'en-US', timezoneId: 'UTC' },
  webServer: {
    env: { VITE_MAJOM_NOTE_URL_TEMPLATE: 'https://notes.example.test/#note/{noteId}' },
    command: 'npx vite --host 127.0.0.1 --port 5187 --strictPort',
    url: 'http://127.0.0.1:5187',
  },
});
