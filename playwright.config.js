const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'testes',
  testMatch: '**/*.spec.js',
  snapshotPathTemplate: '{testDir}/fotos/{testFileName}/{arg}{ext}',
  timeout: 150000,
  workers: process.env.CI ? 2 : 4,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  expect: {
    timeout: 30000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.002 },
    toMatchSnapshot: { maxDiffPixelRatio: 0.002 },
  },
  use: {
    browserName: 'chromium',
    launchOptions: {
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
});
