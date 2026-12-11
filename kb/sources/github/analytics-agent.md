---
project: "analytics-agent"
repo: "https://github.com/sid-2672/Autonomous-Analytics-Agent"
fetched: "2026-12-11"
---

# Autonomous Analytics Agent

A local-first, multi-agent pipeline that automates the core data science
workflow — cleaning, exploratory analysis, modeling, visualization, and
business-insight synthesis — over a CSV/Excel/JSON/Parquet file, via either
a CLI or a Streamlit GUI.

Everything runs locally against pandas/scikit-learn: no API keys, no cloud
dependency, no data leaves your machine.

## Quick start

```bash
pip install -r requirements.txt

python main.py demo-data                        # generate a sample dataset
python main.py analyze datasets/demo_data.csv    # run the full pipeline
# or:
python main.py gui                               # launch the interactive GUI
```

See [docs/INSTALLATION.md](docs/INSTALLATION.md) for details.

## The five agents

| Agent | Does |
|---|---|
| `DataCleanerAgent` | Missing-value imputation, duplicate removal, data-quality scoring |
| `EDAAgent` | Statistical summaries, correlation analysis, distribution/outlier detection |
| `ModelAgent` | Auto-detects a target, picks classification/regression, trains a Random Forest, ranks feature importance |
| `VisualizerAgent` | Correlation heatmaps, distributions, box plots, missing-value maps |
| `InsightAgent` | Executive summary, key findings, recommendations, risks, opportunities |

Full pipeline order and what each step feeds the next: [docs/WORKFLOWS.md](docs/WORKFLOWS.md).

## Documentation

| Doc | Covers |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Module layout, why agents delegate to `analytics/`+`visualization/`, what's built vs. planned |
| [INSTALLATION.md](docs/INSTALLATION.md) | Setup |
| [USAGE.md](docs/USAGE.md) | CLI + GUI reference |
| [WORKFLOWS.md](docs/WORKFLOWS.md) | The agent pipeline, in detail |
| [CONFIGURATION.md](docs/CONFIGURATION.md) | What's actually configurable today |
| [API_REFERENCE.md](docs/API_REFERENCE.md) | Function/class signatures for scripting against this as a library |
| [DEVELOPMENT.md](docs/DEVELOPMENT.md) | Running tests, adding an agent or a chart |
| [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Common errors |
| [BENCHMARKS.md](docs/BENCHMARKS.md) | Current (unmeasured) performance status |

## Project status

This is a deterministic pandas/scikit-learn pipeline today — the "agents"
are procedural analysis steps with narrated logging, not LLM-backed
reasoning. A local-LLM layer (Ollama-based), an orchestrator/planner, and a
memory subsystem are on the roadmap but not yet implemented; see
[ARCHITECTURE.md](docs/ARCHITECTURE.md#whats-real-vs-planned).

## License

MIT — see [LICENSE](LICENSE).
