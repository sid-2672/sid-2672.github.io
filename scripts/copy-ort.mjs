/** Self-host the ONNX Runtime Web runtime (WebGPU+WASM "jsep" build) under public/ort/. Runs before dev/build. */
import { mkdirSync, copyFileSync } from 'node:fs';
const src = 'node_modules/onnxruntime-web/dist/';
mkdirSync('public/ort', { recursive: true });
for (const f of ['ort-wasm-simd-threaded.jsep.wasm', 'ort-wasm-simd-threaded.jsep.mjs']) copyFileSync(src + f, 'public/ort/' + f);
console.log('copied ORT runtime → public/ort/');
