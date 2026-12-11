# Third-party notices

| Component | Where | License |
|---|---|---|
| **Ultralytics YOLO11n** model weights (ONNX export via `webnn/yolo11n` on Hugging Face) | `public/models/yolo11n*.onnx` | **AGPL-3.0**. © Ultralytics. https://github.com/ultralytics/ultralytics |
| Sample image `bus.jpg` (Ultralytics assets) | `public/samples/bus.jpg` | AGPL-3.0. © Ultralytics |
| Hero footage "DiagonalCrosswalkYongeDundas.webm" by Raysonho (Wikimedia Commons), cut and graded by `scripts/make-hero.ts` | `public/hero/` | **CC0 1.0**. https://commons.wikimedia.org/wiki/File:DiagonalCrosswalkYongeDundas.webm |
| FFmpeg (used at build time to cut, grade and encode the hero) | build tool, not distributed | LGPL/GPL |
| ONNX Runtime Web | loaded at runtime (jsDelivr, or self-hosted copy) | MIT. © Microsoft |
| Astro, React | build and runtime | MIT |
| BAAI bge-base-en-v1.5, bge-reranker-base (via Cloudflare Workers AI) | API | MIT |
| Llama 4 Scout (via Cloudflare Workers AI) | API | Llama 4 Community License |
| Space Mono, Anton SC, Instrument Serif (Google Fonts) | fonts | SIL OFL 1.1 |

**AGPL-3.0 note.** The YOLO11 weights are distributed under AGPL-3.0, and this site serves them to visitors' browsers. This repository is public, and its complete source, including how the model is used (`src/lib/vision/`), is available here.
