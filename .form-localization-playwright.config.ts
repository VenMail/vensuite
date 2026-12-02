import { defineConfig } from '@playwright/test'
export default defineConfig({ testDir: './tests', use: { baseURL: 'http://localhost:5173', browserName: 'chromium', launchOptions: { executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] } }, webServer: { command: './node_modules/.bin/vite --host 127.0.0.1', url: 'http://127.0.0.1:5173', reuseExistingServer: true } })
