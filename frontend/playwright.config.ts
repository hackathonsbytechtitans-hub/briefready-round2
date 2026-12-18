import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:4173' },
  webServer: [
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: 'VITE_SUPABASE_URL=https://example.supabase.co npm run dev -- --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4174',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: 'VITE_SUPABASE_URL=https://iyuesoqwffbtsdontvta.supabase.co VITE_SUPABASE_ANON_KEY=sb_publishable_HWIeIt-7fRdWaTLfiyi2eA_0uWJMxRW npm run dev -- --host 127.0.0.1 --port 4175 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4175',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
})
