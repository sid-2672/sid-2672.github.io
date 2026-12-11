---
title: "Self-Healing Video Analytics Pipeline"
num: "02"
chapter: perceive
repo: "https://github.com/sid-2672/Video-analytics-pipeline"
summary: "People-counting system running YOLOv11 + BoT-SORT as distributed worker processes under a supervisor that detects and restarts crashed or frozen workers — built to run unattended for days, not to win a benchmark."
tags: ["YOLOv11", "BoT-SORT", "OpenCV"]
order: { recruiter: 2, professor: 2 }
depth:
  - label: "Problem"
    text: "Long-running unattended perception systems fail quietly — a frozen worker looks identical to a healthy one from the outside."
  - label: "Approach"
    text: "A central supervisor process monitors and auto-restarts crashed or frozen workers. Directional entry/exit counts are derived from tracker trajectories using line-crossing gate logic over persistent object identities, not raw per-frame detections."
  - label: "Engineering hurdle"
    text: "Exposing live CPU/GPU/memory telemetry alongside throughput, so degradation is visible before it becomes an outage instead of after."
  - label: "Note"
    text: "The self-healing/supervisor pattern here is the same one behind the 5-stream RTSP pipeline I run at nhance.ai — this is the personal, from-scratch version, built independently to go deeper on the reliability side."
---
