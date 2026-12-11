/**
 * "The stack behind those numbers" — React Bits LogoLoop over the tools Siddharth has actually used
 * (résumé + project write-ups only). Icons: simple-icons (CC0), imported individually so only these ship.
 * Clicking a tool jumps to the 06 Ship stack and highlights every place it was used (see lib/chrome.ts),
 * or straight to the project when the tool belongs to one project only.
 * Keyboard/screen-reader users get the same information in the stack grid, so loop links aren't tabbable.
 */
import {
  siPython, siCplusplus, siJavascript, siPytorch, siTensorflow, siOpencv, siUltralytics, siLangchain, siMilvus,
  siGooglegemini, siMeta, siDeepgram, siFastapi, siDocker, siMongodb, siReact, siNodedotjs, siStreamlit,
  siScikitlearn, siHuggingface, siRoboflow, siLinux, siGit, siN8n, siPandas,
} from 'simple-icons';
import LogoLoop from '../components/bits/LogoLoop';

const LIME = '#c8f135';
// stack: name of the button in the 06 Ship stack grid; href: direct jump when it's one project
const TOOLS = [
  { icon: siPython, title: 'Python', stack: 'Python' },
  { icon: siUltralytics, title: 'YOLOv8 / v11', stack: 'YOLOv8 / v11' },
  { text: 'OpenVINO', title: 'OpenVINO', stack: 'OpenVINO' },
  { text: 'BoT-SORT', title: 'BoT-SORT', stack: 'BoT-SORT' },
  { icon: siOpencv, title: 'OpenCV', stack: 'OpenCV' },
  { icon: siMilvus, title: 'Milvus', stack: 'Milvus / FAISS' },
  { icon: siLangchain, title: 'LangChain', stack: 'LangChain' },
  { icon: siGooglegemini, title: 'Gemini', stack: 'Gemini / OpenAI / Llama 3' },
  { icon: siMeta, title: 'Llama', stack: 'Gemini / OpenAI / Llama 3' },
  { text: 'Groq', title: 'Groq', to: '#p-voice-agent' },
  { icon: siDeepgram, title: 'Deepgram', to: '#p-voice-agent' },
  { icon: siFastapi, title: 'FastAPI', stack: 'FastAPI · asyncio · WebSockets' },
  { icon: siPytorch, title: 'PyTorch', stack: 'PyTorch / TensorFlow' },
  { icon: siTensorflow, title: 'TensorFlow', stack: 'PyTorch / TensorFlow' },
  { icon: siScikitlearn, title: 'scikit-learn', to: '#p-sentiment-dashboard' },
  { icon: siHuggingface, title: 'Hugging Face', to: '#p-sentiment-dashboard' },
  { icon: siPandas, title: 'pandas', to: '#p-financial-chatbot' },
  { icon: siStreamlit, title: 'Streamlit', to: '#p-financial-chatbot' },
  { icon: siRoboflow, title: 'Roboflow', to: '#publication' },
  { icon: siDocker, title: 'Docker', stack: 'Docker' },
  { icon: siMongodb, title: 'MongoDB', stack: 'MongoDB' },
  { icon: siReact, title: 'React', stack: 'Node.js / React' },
  { icon: siNodedotjs, title: 'Node.js', stack: 'Node.js / React' },
  { icon: siJavascript, title: 'JavaScript', stack: 'JavaScript' },
  { icon: siCplusplus, title: 'C++', to: '#ship' },
  { icon: siLinux, title: 'Linux', stack: 'Linux (Fedora/Ubuntu) · n8n' },
  { icon: siN8n, title: 'n8n', stack: 'Linux (Fedora/Ubuntu) · n8n' },
  { icon: siGit, title: 'Git', stack: 'Git / CI/CD' },
];

const logos = TOOLS.map((t) => ({ ...t, node: true, hoverColor: LIME }));

function renderItem(item) {
  const href = item.to ?? '#ship'; // not `href`: LogoLoop would wrap the item in its own new-tab link (nested <a>)
  return (
    <a className="sl-item" href={href} data-stack={item.stack} tabIndex={-1} aria-label={`${item.title} — where it was used`} draggable={false}>
      {item.icon ? (
        <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
          <path d={item.icon.path} />
        </svg>
      ) : (
        <span className="sl-text">{item.text}</span>
      )}
    </a>
  );
}

export default function StackLoop() {
  return (
    <>
      <LogoLoop
        logos={logos}
        renderItem={renderItem}
        speed={42}
        logoHeight={34}
        gap={64}
        hoverSpeed={0}
        muted={0.55}
        focus={0.45}
        labels="hover"
        scrollBoost={0.35}
        fadeOutWidth={0.16}
        ariaLabel="Tools Siddharth has used in production and projects (also listed in 06 Ship)"
      />
      <style>{`
        .stack-strip .logoloop__content { color: rgba(255,255,255,0.82); }
        .sl-item { display: inline-flex; align-items: center; color: inherit; text-decoration: none; }
        .sl-text { font: 700 0.42em/1 var(--font-mono); letter-spacing: 0.08em; text-transform: uppercase; border: 1px solid currentColor; border-radius: 6px; padding: 0.42em 0.6em; }
        .logoloop__tip { font-family: var(--font-mono); color: ${LIME}; letter-spacing: 0.04em; }
      `}</style>
    </>
  );
}
