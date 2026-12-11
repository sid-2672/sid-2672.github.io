// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

import { readFileSync } from 'node:fs';
const ORT_VERSION = JSON.parse(readFileSync('./node_modules/onnxruntime-web/package.json', 'utf8')).version;

export default defineConfig({
  vite: { define: { ORT_VERSION: JSON.stringify(ORT_VERSION) } },
  site: 'https://sid-2672.github.io',
  integrations: [react()],
  build: { inlineStylesheets: 'auto' },
});
