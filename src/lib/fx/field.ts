/**
 * Ambient GLSL backgrounds — original shaders, rendered on the visitor's GPU instead of shipping video.
 * One tiny WebGL1 renderer per canvas; renders only while on screen, at reduced resolution,
 * and freezes on a single frame under prefers-reduced-motion. Falls back to a CSS gradient
 * (the canvas simply stays transparent) when WebGL isn't available.
 *
 * Presets: 'signal' (interfering signal traces), 'grid' (scanned terrain lattice), 'flow' (warped noise
 * with lime sparks). Monochrome with a single lime accent, matching the site.
 */
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const COMMON = `
precision highp float;
uniform vec2 r; uniform float t; uniform vec2 m;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a*n(p); p *= 2.02; a *= 0.5; } return v; }
const vec3 LIME = vec3(0.784, 0.945, 0.208);
`;

const FRAG: Record<string, string> = {
  // Many faint signal traces; one lime carrier that the others lock onto near the cursor.
  signal: `${COMMON}
void main(){
  vec2 uv = gl_FragCoord.xy / r; vec2 q = (gl_FragCoord.xy - 0.5*r) / r.y;
  float c = 0.0;
  for (int i = 0; i < 9; i++){
    float fi = float(i);
    float y = 0.08*sin(q.x*3.0*(1.0+0.15*fi) + t*0.35*(1.0+0.1*fi) + fi) + 0.035*fbm(vec2(q.x*2.0 + t*0.1, fi)) + (fi-4.0)*0.07;
    c += 0.0016 / abs(q.y - y);
  }
  float lime = 0.0022 / abs(q.y - 0.06*sin(q.x*2.2 - t*0.5) - 0.02*fbm(q*3.0 + t*0.2));
  vec3 col = vec3(c*0.3) + LIME*lime*0.55;
  col *= smoothstep(1.2, 0.2, length(uv - 0.5)*1.6);
  col *= 0.35 + 0.65*smoothstep(0.08, 0.5, abs(uv.y - 0.5) + 0.25*abs(uv.x - 0.5)); // quiet pool behind the text
  gl_FragColor = vec4(col, 1.0);
}`,
  // A perspective lattice with a scanning band — "measurement" for the metrics section.
  grid: `${COMMON}
void main(){
  vec2 q = (gl_FragCoord.xy - 0.5*r) / r.y;
  float horizon = 0.12;
  float d = horizon - q.y;
  vec3 col = vec3(0.0);
  if (d > 0.0){
    vec2 g = vec2(q.x / d, 1.0 / d + t*0.6);
    float hgt = fbm(g*0.35) * 0.35;
    g.y += hgt;
    vec2 gl = abs(fract(g*0.5) - 0.5) / fwidthApprox(g);
    float line = 1.0 - clamp(min(gl.x, gl.y), 0.0, 1.0);
    float fade = smoothstep(0.0, 0.5, d) * (1.0 - smoothstep(0.6, 1.3, d));
    col = vec3(line) * 0.35 * fade;
    float scan = exp(-pow((fract(t*0.08) * 1.4 - d) * 12.0, 2.0));
    col += LIME * line * scan * 0.9 * fade;
  }
  col += vec3(0.02) * (1.0 - abs(q.y - horizon) * 3.0);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`.replace('fwidthApprox(g)', 'vec2(0.02 / max(d, 0.02))'),
  // Domain-warped flow field with sparse lime sparks — "adaptive" texture for capabilities.
  flow: `${COMMON}
void main(){
  vec2 q = (gl_FragCoord.xy - 0.5*r) / r.y;
  vec2 w = vec2(fbm(q*1.3 + t*0.03), fbm(q*1.3 + vec2(5.2, 1.3) - t*0.025));
  float v = fbm(q*1.8 + 1.6*w);
  // topographic contours of the field: thin, evenly spaced iso-lines
  float iso = v * 14.0;
  float d = abs(fract(iso) - 0.5);
  float line = 1.0 - smoothstep(0.0, 0.06 + 0.02*(1.0 - v), d);
  float major = step(0.5, fract(iso * 0.2)) ; // every fifth line slightly brighter
  vec3 col = vec3(0.015) + vec3(line) * (0.10 + 0.10*major);
  // sparse lime "readings" drifting along the contours
  float spark = smoothstep(0.992, 1.0, n(q*55.0 + floor(t*1.5))) * line;
  col += LIME * spark * 1.4;
  col *= 1.0 - 0.55*length(q);
  gl_FragColor = vec4(col, 1.0);
}`,
};

export type Preset = keyof typeof FRAG;

export function mountField(canvas: HTMLCanvasElement, preset: Preset, scale = 0.5) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return () => {};
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG[preset]));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('field shader failed', gl.getProgramInfoLog(prog)); return () => {}; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(prog, 'r'), uT = gl.getUniformLocation(prog, 't'), uM = gl.getUniformLocation(prog, 'm');

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false, raf = 0;
  const t0 = performance.now() - Math.random() * 20000;
  const resize = () => {
    const dpr = Math.min(1.5, devicePixelRatio || 1) * scale;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const frame = (now: number) => {
    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform2f(uM, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (visible && !reduce && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const start = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };
  resize();
  const ro = new ResizeObserver(() => { resize(); if (!visible || reduce) frame(performance.now()); });
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else cancelAnimationFrame(raf); }, { rootMargin: '100px' });
  io.observe(canvas);
  const onVis = () => { if (!document.hidden && visible) start(); };
  document.addEventListener('visibilitychange', onVis);
  frame(performance.now());
  return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); };
}
