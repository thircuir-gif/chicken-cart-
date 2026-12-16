import { defineConfig } from '@playwright/test';

// Browser tests for the Godot web build in dist/next/ (run tools/godot-export.sh first).
export default defineConfig({
  testDir: 'e2e-godot',
  timeout: 240_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5299/chicken-cart-/next/',
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: {
    command: 'node tools/serve-dist.cjs 5299',
    url: 'http://localhost:5299/chicken-cart-/next/',
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
