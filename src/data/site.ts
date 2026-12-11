/**
 * Non-project content, ported verbatim from the previous index.html.
 * Strings may contain trusted inline HTML (<em>, <strong>, <a>).
 * Rule: nothing here may claim more than the résumé / academic CV.
 */

export const person = {
  name: 'Siddharth Prabhu',
  first: 'Siddharth',
  last: 'Prabhu.',
  handle: 'sid_2672',
  location: 'Bengaluru, India',
  email: 'siddharthprabhu22@gmail.com',
  resume: '/Siddharth_Prabhu_resume.pdf',
  tagline:
    "AI Engineer building <strong>production-grade systems</strong> that don't break at 3am. RAG pipelines, edge vision, and agentic workflows — the fun stuff.",
  description:
    "AI Engineer at Octo Labs, building production RAG, edge computer vision, and agentic systems. IEEE-published, edge-first, and obsessive about systems that don't quietly break.",
};

/** The pipeline the visitor's "request" travels through. */
export const chapters = [
  { id: 'boot', num: '00', name: 'Boot', blurb: 'Who this is' },
  { id: 'about', num: '01', name: 'About', blurb: 'Who this is' },
  { id: 'retrieve', num: '02', name: 'Retrieve', blurb: 'RAG & documents' },
  { id: 'perceive', num: '03', name: 'Perceive', blurb: 'Vision & edge' },
  { id: 'reason', num: '04', name: 'Reason', blurb: 'Agents & ML' },
  { id: 'speak', num: '05', name: 'Speak', blurb: 'Real-time voice' },
  { id: 'ship', num: '06', name: 'Ship', blurb: 'Experience & stack' },
  { id: 'questions', num: '07', name: 'Questions', blurb: 'Research & paper' },
  { id: 'logs', num: '08', name: 'Logs', blurb: 'Writing & now' },
  { id: 'handshake', num: '09', name: 'Handshake', blurb: 'Contact' },
] as const;
export type ChapterId = (typeof chapters)[number]['id'];

/** Headline numbers — each one appears verbatim on the résumé. */
export const stats = [
  { value: '<250', unit: 'ms', label: 'p95 latency, production RAG over 10k+ docs' },
  { value: '90', unit: '%+', label: 'cut in document turnaround' },
  { value: '5', unit: '×30fps', label: 'concurrent RTSP streams on the edge' },
  { value: '150→90', unit: 'ms', label: 'inference latency via OpenVINO (−40%)' },
];

export const about = {
  heading: 'Making AI that actually <em>works</em> in the wild.',
  paragraphs: [
    "I'm an AI Engineer at Octo Labs, where I'm building the computer vision system behind ZenoVision, a machine that inspects garments for defects like puckering, stains and uncut threads. Before that, as a trainee data science engineer at nhance.ai, I spent my days wrangling edge deployments, building RAG pipelines that don't hallucinate, and making production systems that quietly run without drama.",
    'B.E. in Electronics &amp; Communication from Siddaganga Institute of Technology. NCC Sergeant. Published at IEEE. Writes on Medium about algorithms, AI burnout, and things that make me think too hard at 2am.',
    "Outside my AI work, I've started exploring game development through Nexora.",
    'I like building things that are <em>fast, honest, and a little bit clever.</em>',
  ],
  facts: [
    { title: 'Based in Bengaluru', desc: 'Open to on-site, hybrid, or remote opportunities' },
    { title: 'Edge-first mindset', desc: 'Models should run where the data lives — not in some distant cloud' },
    { title: 'NCC Sergeant', desc: 'Leadership, discipline, and not crying when code fails — learned here' },
    { title: 'Medium writer', desc: '@algorithm-alchemist — honest takes on AI, data, and the industry' },
  ],
};


export const chapterIntros: Record<'retrieve' | 'perceive' | 'reason' | 'speak', { title: string; lede: string }> = {
  retrieve: {
    title: 'Finding the right<br>context, fast.',
    lede: 'At nhance.ai, in production: a RAG assistant over 10k+ technical documents using Milvus hybrid (dense + sparse) retrieval, held under 250ms at p95 — the tail, not the mean, is the metric that matters. Plus multimodal document-intelligence workflows with Gemini across native PDFs and scanned images.',
  },
  perceive: {
    title: 'Seeing, tracking,<br>staying up.',
    lede: 'Now at Octo Labs: building the computer vision system for ZenoVision, an automated inspection machine for the apparel industry that detects garment defects such as puckering, stains and uncut threads. At nhance.ai, in production: an edge video-analytics pipeline processing 5 concurrent RTSP streams at 30 FPS with YOLOv11 + BoT-SORT, with inference latency cut from 150ms to 90ms (40%) through OpenVINO graph optimization. Before that, an IEEE-published traffic-surveillance system.',
  },
  reason: {
    title: 'Agents that check<br>their own work.',
    lede: 'Agents that execute code instead of guessing numbers, a multi-agent analytics pipeline that runs entirely on your own machine, and a head-to-head comparison of classical ML, RNNs and Transformers on the same task.',
  },
  speak: {
    title: 'Latency you<br>can hear.',
    lede: 'In a cascaded speech → LLM → speech pipeline, the dominant cost is serialization between stages — not any single model. The work is in hiding that.',
  },
};

export const research = {
  intro: [
    "My interest sits somewhere between the method and the deployment: how detection and tracking models actually behave under real constraints — limited compute, several concurrent streams, processes that have to stay up for days without anyone watching them — and how much you can make them faster and more reliable without quietly giving up accuracy.",
    'Most of what\'s on this page came from shipping a system first and getting curious about the "why" underneath it second, not the other way around. That\'s probably the honest description of where I am right now: an engineer who keeps finding a research question hiding under a deployment problem.',
  ],
  areas: [
    'Computer Vision &amp; Video Understanding',
    'Real-Time / Low-Latency Systems',
    'Efficient Inference &amp; Edge Deployment',
    'Multi-Object Tracking',
    'Multimodal Document Understanding',
    'Retrieval-Augmented &amp; Agentic LLM Systems',
  ],
  questions: [
    'How much accuracy do you actually give up making a detection/tracking model edge-deployable — and is that floor fixed, or a function of how carefully you optimize the graph?',
    'For a RAG system, is p95 latency actually the right thing to optimize, or just the easiest one to measure? What would it mean to measure whether retrieved context is <em>right</em>, not just fast?',
    'Adaptive per-modality ingestion — OCR here, direct parsing there — gets you pretty far on multimodal documents. Where does that stitched-pipeline approach actually break, and is that the point where a real multimodal model earns its cost?',
    'Long-running, unattended perception systems fail differently than benchmark runs do. What would it take to actually define "reliable" for a system that has to stay correct for weeks, not for one held-out test set?',
  ],
};

export const publication = {
  venue: 'IEEE ESCI 2024',
  title: 'Image Processing Based Traffic Surveillance',
  authors: 'S. Prabhu, et al.',
  authorsNote: '',
  url: 'https://ieeexplore.ieee.org/document/10561319',
  urlLabel: 'IEEE Xplore: 10561319',
  body: [
    {
      label: 'Problem',
      text: 'Manual enforcement of two-wheeler traffic law is limited in coverage and inconsistently applied. This project asked whether commodity surveillance footage alone is enough to detect a violation and attribute it to a specific vehicle.',
    },
    {
      label: 'Dataset',
      text: '5,000+ traffic-surveillance frames, co-collected and manually annotated (Roboflow) for helmet use, triple-riding, and mobile-phone use while riding.',
    },
    {
      label: 'Method',
      text: 'A custom convolutional network for multi-violation classification, coupled to a downstream license-plate localization and character-extraction stage — so a detected violation resolves to an identifiable vehicle, not just a flagged frame.',
    },
    {
      label: 'Result',
      text: '92% F1-score on held-out annotated frames. Accepted and published in the IEEE ESCI 2024 proceedings, indexed in IEEE Xplore.',
    },
    {
      label: 'Code',
      text: 'Not public — this was a final-year academic project; the codebase sits with the institution rather than a personal repository.',
    },
  ],
  note: '',
};

/** Stack, grouped as before; `where` links a tool to the places it was actually used. */
export const stack = [
  {
    group: 'Languages',
    items: [
      { name: 'Python', where: ['mtech', 'voice-agent', 'video-analytics', 'multimodal-doc-qa', 'financial-chatbot', 'analytics-agent', 'sentiment-dashboard'] },
      { name: 'JavaScript', where: ['nhance'] },
      { name: 'C++', where: [] },
      { name: 'SQL', where: [] },
      { name: 'Bash', where: [] },
    ],
  },
  {
    group: 'GenAI &amp; LLM',
    items: [
      { name: 'LangChain', where: ['financial-chatbot'] },
      { name: 'RAG · hybrid retrieval', where: ['nhance', 'multimodal-doc-qa'] },
      { name: 'Milvus / FAISS', where: ['nhance', 'multimodal-doc-qa'] },
      { name: 'Agents (ReAct, multi-agent)', where: ['financial-chatbot', 'analytics-agent'] },
      { name: 'Gemini / OpenAI / Llama 3', where: ['nhance', 'financial-chatbot', 'multimodal-doc-qa'] },
      { name: 'Prompt Engineering', where: [] },
    ],
  },
  {
    group: 'Vision &amp; Edge',
    items: [
      { name: 'OpenVINO', where: ['nhance'] },
      { name: 'YOLOv8 / v11', where: ['nhance', 'video-analytics'] },
      { name: 'BoT-SORT', where: ['nhance', 'video-analytics'] },
      { name: 'OpenCV', where: ['video-analytics'] },
      { name: 'PyTorch / TensorFlow', where: ['sentiment-dashboard'] },
      { name: 'CNN / LSTM / RNN', where: ['sentiment-dashboard', 'ieee'] },
    ],
  },
  {
    group: 'Backend &amp; DevOps',
    items: [
      { name: 'FastAPI · asyncio · WebSockets', where: ['nhance', 'multimodal-doc-qa', 'voice-agent'] },
      { name: 'Node.js / React', where: ['nhance'] },
      { name: 'MongoDB', where: ['nhance'] },
      { name: 'Docker', where: ['nhance', 'multimodal-doc-qa'] },
      { name: 'Git / CI/CD', where: [] },
      { name: 'Linux (Fedora/Ubuntu) · n8n', where: [] },
    ],
  },
];

export const writing = [
  {
    date: 'Jun 2026',
    title: 'MLOps as a GIF',
    excerpt: 'Turning MLOps concepts into a single looping image — because some ideas click faster as a picture than a paragraph.',
    url: 'https://algorithm-alchemist.medium.com/mlops-as-a-gif-2b6028bd7330',
  },
  {
    date: 'Apr 2026',
    title: 'I Ditched Windows 11 for Linux: Stress-Testing 6 Distros on a Gaming Laptop',
    excerpt: 'From bloatware fatigue to finding the perfect gaming OS. RTX 1650, Ryzen, and some strong opinions.',
    url: 'https://algorithm-alchemist.medium.com/i-ditched-windows-11-for-linux-stress-testing-6-distros-on-a-gaming-laptop-866de2d7bdb0',
  },
  {
    date: 'Apr 2026',
    title: 'Escaping MLOps Tutorial Hell: Architecting Pipelines from First Principles',
    excerpt: "You're staring at two monitors. One has a YouTube tutorial. The other has your broken pipeline. There's a better way.",
    url: 'https://algorithm-alchemist.medium.com/escaping-mlops-tutorial-hell-architecting-pipelines-from-first-principles-79d9b3e8a7a3',
  },
  {
    date: 'Oct 2025',
    title: 'How Algorithms Quietly Decide Who You Are',
    excerpt: 'And why that should freak you out... just a little. A deep dive into recommendation engines and identity.',
    url: 'https://algorithm-alchemist.medium.com/how-algorithms-quietly-decide-who-you-are-614cb8e16c81',
  },
];

export const now: { label: string; text: string; meta?: string }[] = [
  {
    label: 'Exploring',
    text: 'Game development, through Nexora.',
  },
];

export const links = [
  { name: 'LinkedIn', handle: 'siddharth-prabhu-', short: 'IN', url: 'https://www.linkedin.com/in/siddharth-prabhu-/' },
  { name: 'GitHub', handle: 'sid-2672', short: 'GH', url: 'https://github.com/sid-2672' },
  { name: 'Medium', handle: 'algorithm-alchemist', short: 'MD', url: 'https://algorithm-alchemist.medium.com/' },
];

