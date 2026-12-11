---
title: "Real-Time Voice Agent (Jarvis)"
num: "01"
chapter: speak
repo: "https://github.com/sid-2672/Voice-agent"
summary: "A local, real-time voice assistant you can interrupt mid-sentence. Deepgram streams speech-to-text and text-to-speech around a streamed Groq LLM response, and an asyncio orchestrator runs each reply as one cancellable turn — so barge-in actually stops the work, not just the audio."
tags: ["asyncio", "Deepgram", "Groq"]
order: { recruiter: 4, professor: 1 }
depth:
  - label: "Problem"
    text: "Minimizing <em>perceived</em> latency in a cascaded speech → LLM → speech pipeline, where the dominant cost is serialization between stages, not any single model's inference time — while still letting the user interrupt."
  - label: "Approach"
    text: "One continuous loop: the microphone streams to STT for the whole session, and each final transcript starts a single cancellable turn — one asyncio task running LLM → sentence-aware chunker → streaming TTS → playback. Playback starts on the first TTS chunk, not after the full response. STT, LLM, TTS and audio sit behind small swappable interfaces."
  - label: "Engineering hurdle"
    text: "Making barge-in real: an interruption drains the playback queue (silent within one audio callback period) and cancels the in-flight turn with genuine asyncio cancellation, so the LLM and TTS connections actually close instead of generating a reply nobody hears. Barge-in detection is energy + transcript based with a cooldown — deliberately simple, and documented as weaker than a neural VAD in noisy rooms."
  - label: "Measured"
    text: "Component timings measured during development (real APIs): Groq ~520ms to first token; Deepgram TTS ~330ms to first audio byte once warm (~1000ms cold). End-to-end mic-to-first-audio was not measured with real audio hardware; the README's own estimate is 1–2 seconds for a short exchange."
  - label: "Testing"
    text: "36 tests with fake, time-controllable providers cover chunking edge cases, barge-in logic and the orchestrator's cancellation semantics; a --mock mode runs the whole pipeline with no API keys and no audio hardware."
---
