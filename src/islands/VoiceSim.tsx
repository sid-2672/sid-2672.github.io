import { useMemo, useState } from 'react';

/**
 * SIMULATION of the latency problem the voice agent solves: when does the
 * listener hear the first sound? Compares "wait for the whole reply" with
 * streaming LLM tokens into TTS under a flush policy. All timings are
 * adjustable ASSUMPTIONS — not measurements of his system.
 */

const REPLY =
  "Sure — your next meeting is at three, with the design team, in the small room upstairs. Want me to let them know you'll be about five minutes late?";
const CHARS_PER_TOKEN = 4;
type Policy = 'punct' | 'chars' | 'both';

function chunksFor(text: string, policy: Policy, n: number) {
  // returns end-index of each flushed chunk
  const ends: number[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const punct = /[,.;:!?—]/.test(ch) && (i + 1 === text.length || text[i + 1] === ' ');
    // character trigger fires at the first word boundary past N chars (never mid-word)
    const long = i + 1 - start >= n && (text[i + 1] === ' ' || i + 1 === text.length);
    if ((policy !== 'chars' && punct) || (policy !== 'punct' && long)) { ends.push(i + 1); start = i + 1; }
  }
  if (start < text.length) ends.push(text.length);
  return ends;
}

export default function VoiceSim() {
  const [stt, setStt] = useState(200);
  const [ttft, setTtft] = useState(520); // measured in the Jarvis README (Groq, real API)
  const [tps, setTps] = useState(150);
  const [tts, setTts] = useState(330); // measured in the Jarvis README (Deepgram, warm client)
  const [policy, setPolicy] = useState<Policy>('both');
  const [n, setN] = useState(30);

  const m = useMemo(() => {
    const tokenMs = 1000 / tps;
    const arrive = (charIdx: number) => ttft + Math.ceil(charIdx / CHARS_PER_TOKEN) * tokenMs; // ms after STT final
    const full = arrive(REPLY.length);
    const ends = chunksFor(REPLY, policy, n);
    const firstFlush = arrive(ends[0]);
    const lens = ends.map((e, i) => e - (ends[i - 1] ?? 0));
    const sorted = [...lens].sort((a, b) => a - b);
    return {
      sequential: { llm: full, first: stt + full + tts },
      streaming: { llm: firstFlush, first: stt + firstFlush + tts },
      ends, lens, median: sorted[Math.floor(sorted.length / 2)], full,
      flushTimes: ends.map((e) => stt + arrive(e)),
    };
  }, [stt, ttft, tps, tts, policy, n]);

  const scale = Math.max(m.sequential.first, 1200) * 1.05;
  const pct = (v: number) => `${(v / scale) * 100}%`;
  const saved = m.sequential.first - m.streaming.first;

  const Row = ({ label, llm, first, ticks }: { label: string; llm: number; first: number; ticks?: number[] }) => (
    <div className="vs-row">
      <div className="vs-label">{label}</div>
      <div className="vs-track" role="img" aria-label={`${label}: first audio after ${Math.round(first)} milliseconds`}>
        <span className="seg stt" style={{ left: 0, width: pct(stt) }} title="speech-to-text finalises" />
        <span className="seg llm" style={{ left: pct(stt), width: pct(llm) }} title="LLM generating" />
        <span className="seg tts" style={{ left: pct(stt + llm), width: pct(tts) }} title="TTS to first audio" />
        <span className="vs-first" style={{ left: pct(first) }}><b>{Math.round(first)}ms</b></span>
        {ticks?.map((t, i) => <span key={i} className="vs-tick" style={{ left: pct(t) }} />)}
      </div>
    </div>
  );

  const slider = (label: string, v: number, set: (x: number) => void, min: number, max: number, step: number, unit: string) => (
    <label className="vs-ctl">
      <span className="label">{label} <b>{v}{unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );

  return (
    <div className="vs">
      <div className="lab-head">
        <div className="lab-title">Time to first audio</div>
        <span className="badge sim">Simulation</span>
      </div>
      <div className="lab-body">
        <p className="vs-reply"><span className="label">the reply being spoken</span><br />
          {m.ends.map((e, i) => <span key={i} className="vs-chunk">{REPLY.slice(m.ends[i - 1] ?? 0, e)}</span>)}
        </p>

        <div className="vs-chart">
          <Row label="Wait for full reply" llm={m.sequential.llm} first={m.sequential.first} />
          <Row label="Stream + flush" llm={m.streaming.llm} first={m.streaming.first} ticks={m.flushTimes.slice(1)} />
          <div className="vs-legend label"><i className="stt" />STT endpoint <i className="llm" />LLM tokens <i className="tts" />TTS first audio · ticks = later flushes</div>
        </div>

        <p className="vs-verdict">
          Streaming starts speaking <b>{Math.round(saved)}ms</b> sooner here, sending <b>{m.ends.length}</b> chunks to TTS (median {m.median} chars).
          {m.median < 18 ? ' Very short chunks: fast, but prosody suffers — the voice sounds clipped.' : m.ends[0] > 60 ? ' The first chunk is long, so the listener waits — this is why a character trigger exists.' : ' A reasonable balance between speed and natural phrasing.'}
        </p>

        <fieldset className="vs-policy">
          <legend className="label">TTS flush policy</legend>
          {([['punct', 'Sentence/punctuation boundaries only'], ['chars', `Every ${n} chars`], ['both', `Punctuation or ${n} chars`]] as const).map(([id, l]) => (
            <label key={id}><input type="radio" name="vs-policy" checked={policy === id} onChange={() => setPolicy(id)} /> {l}</label>
          ))}
        </fieldset>

        <div className="vs-ctls">
          {slider('Character trigger', n, setN, 10, 120, 5, ' ch')}
          {slider('STT endpointing (assumed)', stt, setStt, 50, 600, 10, 'ms')}
          {slider('LLM time to first token (default: measured)', ttft, setTtft, 50, 1500, 10, 'ms')}
          {slider('LLM speed (assumed)', tps, setTps, 20, 600, 10, ' tok/s')}
          {slider('TTS time to first audio (default: measured, warm)', tts, setTts, 50, 1200, 10, 'ms')}
        </div>
      </div>
      <div className="lab-foot">
        <p className="whatis">
          <b>What this is:</b> a model of the chunking trade-off any streaming voice agent faces (≈{CHARS_PER_TOKEN} chars/token). The LLM and TTS defaults are component timings measured in the Jarvis README (Groq ~520ms to first token; Deepgram ~330ms to first audio, warm); STT endpointing and LLM speed are assumptions. <b>What it isn't:</b> his code or an end-to-end measurement — Jarvis uses a sentence-aware chunker with minimum-length gating, and its full mic-to-audio latency hasn't been measured on real hardware (the README estimates 1–2 s).
        </p>
      </div>
      <style>{`
        .vs-reply { font: 15px/1.9 var(--font-serif); font-style: italic; margin-bottom: 22px; }
        .vs-chunk { border-bottom: 2px solid var(--signal); margin-right: 4px; padding-bottom: 1px; }
        .vs-chunk:nth-child(even) { border-color: color-mix(in srgb, var(--signal) 40%, transparent); }
        .vs-chart { display: grid; gap: 14px; margin-bottom: 18px; }
        .vs-row { display: grid; grid-template-columns: 150px 1fr; gap: 14px; align-items: center; }
        .vs-label { font: 11.5px var(--font-mono); color: var(--text-2); }
        .vs-track { position: relative; height: 30px; background: var(--bg); border: 1px solid var(--border); }
        .seg { position: absolute; top: 6px; bottom: 6px; transition: left .25s var(--ease-out), width .25s var(--ease-out); }
        .seg.stt, .vs-legend .stt { background: var(--muted); }
        .seg.llm, .vs-legend .llm { background: var(--sky); }
        .seg.tts, .vs-legend .tts { background: var(--signal); }
        .vs-first { position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--ink); transition: left .25s var(--ease-out); }
        .vs-first b { position: absolute; left: 6px; top: 50%; transform: translateY(-50%); font: 700 11px var(--font-mono); white-space: nowrap; }
        .vs-tick { position: absolute; bottom: 0; width: 1px; height: 6px; background: var(--signal); }
        .vs-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: center; }
        .vs-legend i { display: inline-block; width: 10px; height: 6px; margin-right: 5px; }
        .vs-verdict { font-size: 15px; line-height: 1.7; margin-bottom: 18px; }
        .vs-verdict b { color: var(--signal); }
        .vs-policy { border: 0; display: flex; flex-wrap: wrap; gap: 8px 20px; margin-bottom: 18px; font: 12px var(--font-mono); }
        .vs-policy legend { margin-bottom: 8px; }
        .vs-policy input { accent-color: var(--signal); }
        .vs-ctls { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px 24px; }
        .vs-ctl { display: grid; gap: 6px; }
        .vs-ctl b { color: var(--ink); font-weight: 400; }
        .vs-ctl input { width: 100%; accent-color: var(--signal); }
        @media (max-width: 560px) { .vs-row { grid-template-columns: 1fr; gap: 6px; } }
      `}</style>
    </div>
  );
}
