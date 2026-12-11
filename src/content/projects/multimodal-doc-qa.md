---
title: "Multimodal Document QA"
num: "03"
chapter: retrieve
repo: "https://github.com/sid-2672/Multimodal-document-processing-system"
summary: "Document QA service with per-modality ingestion — native PDF text, row-wise Excel parsing, OCR for scanned images — behind /upload and /query REST endpoints, containerized with Docker."
tags: ["FastAPI", "Milvus", "Gemini"]
order: { recruiter: 3, professor: 4 }
depth:
  - label: "Problem"
    text: "A single ingestion path can't handle PDFs, spreadsheets, and scanned images equally well."
  - label: "Approach"
    text: "The ingestion stage auto-detects file type and adapts: Tesseract OCR for images, row-wise parsing for Excel, direct extraction for digital PDFs — then embeds into Milvus for retrieval."
  - label: "Note"
    text: "Same category of system as the RAG assistant I run in production over 10k+ documents at nhance.ai, built independently to go deeper on the ingestion side specifically."
---
