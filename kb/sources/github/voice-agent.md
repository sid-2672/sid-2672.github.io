---
project: "voice-agent"
repo: "https://github.com/sid-2672/Voice-agent"
fetched: "2026-12-11"
---

# Jarvis

A local, real-time voice assistant: you talk, it transcribes, thinks, and talks back — and you can interrupt it mid-sentence. Runs as a single Python process on your own machine, using Deepgram for speech-to-text and text-to-speech and Groq for the LLM.

## Architecture

```
Microphone --> AudioInput --> STT (Deepgram, continuous WebSocket)
                                  |
                          final transcript
                                  v
                        Conversation Manager
                                  v
                          LLM (Groq, streamed)
                                  v
                         Text Chunker (sentence-aware)
                                  v
                          TTS (Deepgram, streamed)
                                  v
                        AudioOutput --> Speakers
```

There is one continuous loop: the microphone stays open and streams to STT for the whole session. Each time STT reports a **final** transcript, the `Orchestrator` (`src/jarvis/pipeline/orchestrator.py`) starts a single cancellable **turn** — one `asyncio.Task` running LLM → chunker → TTS → playback for that utterance.

Interrupting Jarvis is not a boolean flag checked in three separate loops (that was the old design). It's two concrete actions:

1. **`AudioOutput.clear()`** — drops the queued/in-flight playback audio. This is a plain thread-safe queue drain, so playback goes silent within one audio callback period (tens of milliseconds), not after the current buffered response finishes.
2. **`task.cancel()`** on the current turn — real `asyncio` cancellation, propagated through the LLM stream, the chunker, and the TTS stream via `contextlib.aclosing`, so the underlying HTTP/WebSocket connections actually close instead of continuing to generate a response nobody will hear.

A new final transcript always supersedes whatever turn is in flight, whether Jarvis was mid-thought (`PROCESSING`) or actively talking (`SPEAKING`).

### State machine

`IDLE -> LISTENING -> PROCESSING -> SPEAKING -> LISTENING`, with `ERROR` and `SHUTTING_DOWN` as needed. Interruption goes straight from `SPEAKING` back to `LISTENING` — there's no separate "interrupting" state, because the two cancellation actions above are fast enough that a transitional state doesn't buy anything.

### Providers are swappable

`STTProvider`, `LLMProvider`, and `TTSProvider` (`src/jarvis/providers/base.py`) are small ABCs. The orchestrator only knows about these interfaces, never about Deepgram or Groq specifically. Real implementations live in `providers/deepgram.py` and `providers/groq_llm.py`; `providers/mock.py` has fakes that require no API key. `AudioInput`/`AudioOutput` (`src/jarvis/audio/base.py`) are abstracted the same way, with `audio/mock.py` providing hardware-free fakes.

## Features (all of these actually work, and are covered by tests or a real run — see Validation below)

- Continuous streaming STT with automatic reconnect on transient WebSocket errors.
- Genuine streaming TTS: audio playback starts on the *first* chunk from the TTS API, not after the full response is buffered.
- Barge-in: interrupting Jarvis mid-sentence stops audio immediately and cancels the in-flight LLM/TTS generation.
- Sentence-aware text chunking, so TTS requests are neither word-by-word nor one giant end-of-response blob.
- Cross-platform audio device discovery and selection by name or index — no hardcoded device indexes anywhere.
- `--mock` mode: exercises the entire pipeline (fake STT/LLM/TTS, fake audio) with no API keys and no microphone/speaker.
- Centralized, validated configuration with actionable error messages.
- Per-turn latency instrumentation, visible with `--debug`.

## Requirements

- **Python 3.11+** (tested on 3.14). `audioop`, which the old version of this project used for RMS calculation, was removed from the standard library in Python 3.13 — this rewrite uses `numpy` instead, so it isn't affected.
- **OS**: Linux (tested on Fedora with PipeWire/ALSA via PortAudio), macOS, Windows. Audio goes through [`sounddevice`](https://python-sounddevice.readthedocs.io/) (a PortAudio binding), which ships prebuilt wheels for all three — there is no OS-specific code path in this project, and no direct ALSA/`libasound` interaction.
- A working microphone and speaker recognized by your OS.
- API keys: [Deepgram](https://console.deepgram.com) (STT + TTS) and [Groq](https://console.groq.com) (LLM). Not needed for `--mock` mode.

## Installation

```bash
git clone <this-repo>
cd voice-agent

python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate

pip install -e .                 # add "[dev]" too if you want to run the tests

cp .env.example .env
# edit .env and paste in your DEEPGRAM_API_KEY and GROQ_API_KEY
```

## Audio devices

List what your system sees:

```bash
python -m jarvis devices
```

```
INPUT DEVICES

  [default] default
  [7] sysdefault
  [11] Some USB Headset

OUTPUT DEVICES

  [default] default
  [16] Some Bluetooth Speaker
```

By default Jarvis uses your OS's default input/output device. To pin a specific one, either pass a flag:

```bash
python -m jarvis --input-device "USB Headset" --output-device 16
```

or set it in `.env` (`JARVIS_INPUT_DEVICE`, `JARVIS_OUTPUT_DEVICE`) — by name (case-insensitive substring match) or numeric index. If a name matches nothing, or an index doesn't exist, Jarvis fails fast with a message listing what *is* available, rather than silently falling back or crashing deep inside PortAudio.

**Troubleshooting**: if no devices show up, or the app fails to open a stream, check that a sound server is actually running (`pactl info` on Linux, or your OS's sound settings) and that the device isn't held exclusively by another application.

## Usage

```bash
python -m jarvis                 # run normally
python -m jarvis --debug         # + debug logging and per-turn latency
python -m jarvis --mock          # no API keys/hardware - type instead of speaking
python -m jarvis devices         # list audio devices and exit
```

Ctrl+C shuts everything down: the in-flight turn is cancelled, the STT connection is closed, and both audio streams are stopped before the process exits.

## Configuration

Everything tunable lives in environment variables — see `.env.example` for the full list with defaults (sample rate, chunk size, model names, conversation history length, text-chunker thresholds, barge-in sensitivity, log level). Configuration is validated at startup: if something's missing or invalid, you get every problem at once with a concrete fix, not a stack trace.

## Development

```
src/jarvis/
  __main__.py        CLI entry point (`python -m jarvis`)
  config.py           Settings: load + validate from environment
  logging_setup.py
  conversation.py      System prompt + bounded message history
  timing.py             Per-turn latency instrumentation
  audio/
    base.py             AudioInput / AudioOutput interfaces
    devices.py           Device enumeration and selection (sounddevice)
    stream.py            Real callback-based capture/playback
    mock.py               Hardware-free fakes
  providers/
    base.py             STTProvider / LLMProvider / TTSProvider interfaces
    deepgram.py          DeepgramSTT, DeepgramTTS
    groq_llm.py           GroqLLM
    mock.py                MockSTT, MockLLM, MockTTS
  pipeline/
    orchestrator.py     The state machine + turn/cancellation logic
    chunker.py            Sentence-aware text chunking
    barge_in.py            Interruption detection
tests/                  pytest, no API keys or audio hardware required
```

## Testing

```bash
pip install -e ".[dev]"
pytest
```

36 tests cover configuration validation, device resolution, text chunking edge cases (abbreviations, long runs with no punctuation, minimum-length gating), barge-in energy/duration/cooldown logic, conversation history trimming, and — using fake providers with controllable delays — the orchestrator's turn lifecycle and cancellation semantics (a barge-in mid-response cancels the old turn, clears audio, and the new utterance's reply is what actually gets recorded; the interrupted reply never is).

## Debugging and latency

`--debug` turns on per-turn timing, logged as (relative to when the final transcript arrived):

```
turn 3: stt_final=+0ms llm_first_token=+30ms first_text_chunk=+91ms tts_first_byte=+112ms
```

### Measured latency (this machine, real APIs, 2026-08-18)

These are actual measurements taken during development, not marketing numbers:

- **Groq LLM** (`openai/gpt-oss-20b`), short prompt: ~520ms to first token.
- **Deepgram TTS**: ~1000ms to first audio byte on a cold connection, ~330ms once the client has been warmed up by an earlier request in the same session (the app reuses one client for the whole run, so this is what subsequent turns actually see).
- **Deepgram TTS is genuinely streaming**: synthesizing 9.1 seconds of audio took 2.1 seconds wall-clock, arriving as 112 incremental chunks rather than one blob at the end.
- **Deepgram STT round-trip**: real synthesized speech fed back into the STT connection was transcribed correctly, interim results arriving as early as ~2.7s into a 9-word utterance in that test.

End-to-end mic-to-first-audio latency (i.e. including your own speech, VAD/STT finalization delay, LLM, and TTS) was **not** measured with a physical microphone in this environment — see Known Limitations. Rough arithmetic from the pieces above puts a realistic full round-trip in the **1–2 second** range for a short utterance and reply, not the old README's unverified sub-300ms/sub-500ms claims.

## Platform notes

- **Linux (Fedora, Ubuntu/Debian, etc.)**: works through PipeWire, PulseAudio, or plain ALSA — whatever PortAudio finds. No `libasound` ctypes hacks, no hardcoded ALSA device strings.
- **macOS / Windows**: same code path (PortAudio via `sounddevice`); not hardware-tested in this environment, but nothing in the audio layer is Linux-specific. One real platform difference: `SIGTERM`/`SIGINT` handlers are registered via `asyncio.loop.add_signal_handler`, which isn't supported on Windows's default event loop. There, Ctrl+C is instead caught as a `KeyboardInterrupt` around `asyncio.run()` — functional, but shutdown is slightly less graceful than on POSIX.

## Known limitations

Being direct about what this is *not*:

- **Barge-in is energy + transcript based, not a neural VAD.** It requires sustained audio energy above a threshold for a minimum duration plus a non-trivial STT transcript, with a cooldown to prevent double-triggering. This is deliberately simple and dependency-free; it will do worse than a real VAD model in noisy environments.
- **No acoustic echo cancellation.** If your speaker's output bleeds into your microphone, Jarvis's own voice can be picked up by STT and could be misread as a user interruption. Headphones, echo-cancelling hardware, or a directional mic avoid this. This is a known, unsolved gap, not a hidden one.
- **Mid-response barge-in latency wasn't measured with real audio hardware in this environment** (see above) — the orchestrator-level cancellation logic is covered by automated tests with fake, time-controllable providers, and the audio queue's clear-on-interrupt is exercised against real PortAudio streams, but the two haven't been validated together against a live microphone and speaker.
- **The text chunker's abbreviation handling is a small fixed list** (Mr., Dr., etc.) — it won't catch every abbreviation, and multi-period abbreviations like "e.g." aren't specially handled.
- **Groq's model catalog changes.** The default model (`openai/gpt-oss-20b`) was chosen because the README's original default, `llama-3.1-8b-instant`, has been removed from Groq's API entirely. Check `JARVIS_LLM_MODEL` in `.env.example` if you hit a 404 from Groq.
