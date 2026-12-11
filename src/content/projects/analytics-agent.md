---
title: "Autonomous Analytics Agent"
num: "06"
chapter: reason
repo: "https://github.com/sid-2672/Autonomous-Analytics-Agent"
summary: "A local-first multi-agent pipeline (Cleaner → EDA → Model → Visualizer → Insight) that automates the core data-science workflow over a CSV, Excel, JSON or Parquet file from a CLI or Streamlit GUI — no API keys, no cloud, no data leaving the machine."
tags: ["Multi-agent", "pandas", "scikit-learn"]
order: { recruiter: 5, professor: 5 }
depth:
  - label: "Approach"
    text: "Five agents, each with one narrow job: cleaning and data-quality scoring; EDA (summaries, correlations, outliers); modelling (auto-detects a target, picks classification or regression, trains a Random Forest, ranks feature importance); visualization; and an insight summary of findings, risks and recommendations."
  - label: "Why local"
    text: "No API keys, no cloud dependency, no data leaving the machine — a real constraint for sensitive analytics data, not just a cost-saving trick."
  - label: "Status"
    text: "Today the agents are deterministic pandas/scikit-learn steps with narrated logging, not LLM-backed reasoning. A local LLM layer (Ollama), an orchestrator/planner and a memory subsystem are on the roadmap, not yet built."
---
