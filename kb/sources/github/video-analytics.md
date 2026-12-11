---
project: "video-analytics"
repo: "https://github.com/sid-2672/Video-analytics-pipeline"
fetched: "2026-12-11"
---

# Video Analytics Pipeline

A local, self-healing real-time people-counting system: YOLO detection,
Ultralytics-native multi-object tracking (BoT-SORT / ByteTrack), a
line-crossing counter, and a live web dashboard — all coordinated by a
process supervisor that restarts anything that crashes.

Everything runs locally. No cloud services, no telemetry, no API keys.

## What this is (and isn't)

This is a small, focused pipeline with one implemented detector backend
(Ultralytics YOLO) and its two bundled trackers. It's built around clean
interfaces (`detectors/`, `trackers/` registries) so additional backends
— a second detector family, Re-ID, face/attribute models — can be added
without touching the rest of the codebase, but none of those extensions
exist yet. See [docs/model_compatibility.md](docs/model_compatibility.md)
for exactly what's implemented versus roadmap.

## Architecture

```
┌──────────────────┐     ┌────────────────────────┐     ┌──────────────────────┐
│   Video Source    │────▶│  Pipeline (detect +    │────▶│  Analytics Aggregator │
│ (webcam/RTSP/file)│     │  track + count)         │     │                       │
└──────────────────┘     └────────────────────────┘     └──────────────────────┘
                                    │                              │
                                    ▼                              ▼
                          output/counts.json              output/analytics.json
                                                                     │
                                                                     ▼
                                                          ┌──────────────────────┐
                                                          │   Dashboard Server    │
                                                          │  (localhost:8080)     │
                                                          └──────────────────────┘
```

See [docs/architecture.md](docs/architecture.md) for the full module
breakdown and design rationale.

## Project structure

```
configs/            pipeline.yaml (source/detector/tracker/gate), runtime.yaml (dashboard/analytics)
core/                config loading + the detector/tracker registry
detectors/           BaseDetector interface + YOLODetector (Ultralytics)
trackers/            BaseTracker interface + BoT-SORT/ByteTrack selection
pipelines/           LineCrossingPipeline (detection + tracking + counting)
visualization/       shared OpenCV drawing helpers
analytics/           polls counts, tracks process vitals, writes analytics JSON
server/              stdlib HTTP server for the dashboard + /api/status
orchestration/       process supervisor (start/health-check/restart)
benchmarking/        real FPS/latency/memory measurement for the detector
utils/               pure helpers (line-crossing geometry)
scripts/             standalone tools (track_debug.py)
tests/               pytest suite for the pure-logic modules
web/                 static dashboard frontend
docs/                architecture, configuration, CLI, model compatibility
main.py              CLI entrypoint
```

## Getting started

### Prerequisites
- Python 3.10+
- A webcam, video file, or RTSP camera
- A GPU is recommended for real-time performance with larger YOLO variants, but not required

### Installation
```bash
git clone <this-repo>
cd video-analytics-pipeline
pip install -r requirements.txt
```

### Running
```bash
./run.sh
# or, equivalently:
python main.py manager
```
- Dashboard: http://localhost:8080
- Logs: `logs/`
- JSON state: `output/counts.json`, `output/analytics.json`

See [docs/cli_usage.md](docs/cli_usage.md) for the full command reference
(`webcam`, `video`, `camera`, `benchmark`, `analytics`, `dashboard`, and a
`--no-display` headless flag).

## Configuration

All settings live in `configs/pipeline.yaml` and `configs/runtime.yaml` —
see [docs/configuration.md](docs/configuration.md) for every key.

```yaml
# configs/pipeline.yaml
source:
  uri: 0   # 0 for webcam, or "rtsp://user:pass@ip:port/stream"
gate:
  p1: [100, 100]
  p2: [500, 500]
```

Secure a camera credential with an environment variable instead of
committing it:
```bash
export RTSP_URL="rtsp://admin:[removed]/cam"
./run.sh
```

## API

`GET /api/status` returns the current pipeline state:

```json
{
  "metadata": { "title": "Video Analytics Pipeline", "last_updated": "..." },
  "counts": { "in_count": 42, "out_count": 38, "net_count": 4, "total_crossings": 80 },
  "system": { "process_status": "online", "cpu_usage_percent": 12.5, "fps": 24 },
  "detections": [ { "timestamp": "...", "event_type": "IN", "net_count": 4 } ],
  "alerts": []
}
```

## Benchmarking

```bash
python main.py benchmark --frames 200
```

Writes a real JSON + Markdown report to `output/benchmarks/` with
detector latency (avg/p50/p95), FPS, and peak memory, measured on this
machine against the video source in `configs/pipeline.yaml`. There is no
tracking ID-switch or Re-ID/attribute benchmark, because none of those
backends are implemented.

## Testing

```bash
pip install -r requirements-dev.txt
pytest
```

The test suite covers the pure-logic modules (config loading, the
detector/tracker registry, line-crossing geometry) and doesn't require a
camera, GPU, or the CV dependencies to run.

## Troubleshooting

**"Cannot open RTSP stream"** — verify the URL/credentials, test with
`ffplay "rtsp://..."`, and check webcam permissions (`/dev/video0`) if
using `uri: 0`.

**Pipeline keeps restarting** — check `logs/pipeline_stderr.log`. If it's
a memory/model error, switch `detector.model_path` to `yolo11n.pt` (nano)
in `configs/pipeline.yaml`.

**Dashboard is empty** — the analytics aggregator needs a few seconds
after the first detection to populate `output/analytics.json`; also
confirm nothing else is bound to port 8080.

## Roadmap

See [docs/model_compatibility.md](docs/model_compatibility.md) for the
concrete extension points (additional detector backends, standalone
trackers, Re-ID, face/attribute models) and how they'd plug into the
existing registries.
