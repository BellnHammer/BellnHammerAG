// Before & After (experiment): scroll-driven 3D transformation reveal.
// Scroll progress tilts the card into view and "builds" the after photo over the before with a
// noisy copper edge and a blueprint grid (WebGL). Drag across the photo to scrub by hand.
// Falls back to a CSS wipe without WebGL, and to a static side-by-side with reduced motion.
const bx = document.querySelector('.bx');
if (bx && bx.getAttribute('data-mode') !== 'static') init();

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const ramp = (p, a, b) => ease((p - a) / (b - a));

const VERT = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `precision highp float;
varying vec2 uv;
uniform sampler2D uB, uA;
uniform float uR;
uniform vec2 uRes;
uniform vec4 uHole;
uniform float uFloor;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n(p); p *= 2.03; a *= .5; } return v; }
float gridLine(vec2 p, float w){ vec2 q = abs(fract(p) - .5); return max(1. - smoothstep(0., w, .5 - q.x), 1. - smoothstep(0., w, .5 - q.y)); }
void main(){
  float ar = uRes.x / uRes.y;
  // three beats, like the 3D house: layout lines on the framing, drywall sheet by sheet, then the finished room
  float pBlue = smoothstep(0., .16, uR) * (1. - smoothstep(.42, .6, uR));
  float pDry = clamp((uR - .14) / .44, 0., 1.);
  float pFin = clamp((uR - .58) / .42, 0., 1.);

  vec3 b = texture2D(uB, uv).rgb;
  vec3 a = texture2D(uA, uv).rgb;
  float gB = dot(b, vec3(.299, .587, .114));
  b = mix(vec3(gB), b, .9) * .96;
  a = pow(a, vec3(.94)) * vec3(1.04, 1.02, .98);

  // drywall covers the framed walls and leaves the rough opening (uHole: x0, y0, x1, y1) and the slab floor clear
  vec2 px = 3. / uRes;
  float hole = smoothstep(uHole.x - px.x, uHole.x + px.x, uv.x) * (1. - smoothstep(uHole.z - px.x, uHole.z + px.x, uv.x))
             * smoothstep(uHole.y - px.y, uHole.y + px.y, uv.y) * (1. - smoothstep(uHole.w - px.y, uHole.w + px.y, uv.y));
  float wallM = (1. - hole) * smoothstep(uFloor - px.y, uFloor + px.y, uv.y);

  // 4x8 sheets: 10 across, 4 high, hung bottom row first, left to right, each dropping into place
  vec2 g = uv * vec2(10., 4.); vec2 id = floor(g); vec2 f = fract(g);
  float ord = (id.y * 10. + id.x) / 40. * .8 + h(id) * .2;
  float s = clamp((pDry * 1.25 - ord) / .25, 0., 1.);
  float placed = s * s * (3. - 2. * s);
  vec2 ff = f; ff.y += (1. - placed) * .4;
  float inSheet = step(0., ff.y) * step(ff.y, 1.) * step(.001, placed);
  vec3 dw = vec3(.87, .85, .81) * (.94 + .06 * n(uv * 90.));
  float ex = min(ff.x, 1. - ff.x) * uRes.x / 10., ey = min(ff.y, 1. - ff.y) * uRes.y / 4.;
  float seam = 1. - smoothstep(0., 2.2, min(ex, ey));
  vec2 scf = abs(fract(vec2(ff.x * 3., ff.y * 8.) + .5) - .5);
  float screw = 1. - smoothstep(1., 2.2, length(scf * vec2(uRes.x / 30., uRes.y / 32.)));
  float tape = smoothstep(.85, 1., pDry);                     // seams taped & mudded once every sheet is up
  dw *= 1. - seam * .3 * (1. - tape * .7) - screw * .35 * (1. - tape);
  dw = mix(dw, dw * .82, (1. - placed) * .6);                  // still swinging into place: a touch darker
  float dryA = inSheet * wallM;
  vec3 col = mix(b, dw, dryA);

  // layout / blueprint lines drawn over the bare framing, wiping in left to right
  float gl = gridLine(uv * vec2(ar, 1.) * 9., .035) * .8 + gridLine(uv * vec2(ar, 1.) * 36., .02) * .25;
  float wipe = smoothstep(uv.x - .05, uv.x + .05, pBlue * 1.15);
  col = mix(col, col * .55 + vec3(.79, .66, .43) * .55, gl * wipe * pBlue * (1. - dryA));

  // final reveal: a ragged copper edge sweeps the finished room in
  float e = clamp(uv.x * .72 + (1. - uv.y) * .08 + (fbm(uv * vec2(3.2, 4.3)) - .5) * .42 + .1, 0., 1.);
  float t = mix(-.08, 1.08, pFin);
  float d = e - t;
  float band = (1. - smoothstep(0., .07, abs(d))) * step(.001, pFin) * (1. - step(.999, pFin));
  float m = smoothstep(-.012, .012, d);
  col = mix(a, col, m);
  col += vec3(.75, .42, .3) * band * 1.2 + vec3(1., .85, .6) * pow(band, 6.) * .9;
  float sp = step(.985, h(floor(uv * uRes / 3.))) * (1. - smoothstep(0., .05, d)) * step(0., d) * step(.001, pFin);
  col += vec3(1., .7, .4) * sp * 1.4;

  vec2 q = uv - .5; col *= 1. - dot(q, q) * .5;
  gl_FragColor = vec4(col, 1.);
}`;

function init() {
    const card = bx.querySelector('.bx-card');
    const canvas = bx.querySelector('.bx-canvas');
    const steps = [...bx.querySelectorAll('.bx-steps li')];
    const imgB = bx.querySelector('.bx-before'), imgA = bx.querySelector('.bx-after');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

    let gl = null, prog, uR, uRes, raf = 0, onScreen = false;
    let target = 0, shown = 0, manual = null, last = 0, tiltX = 0, tiltY = 0, tx = 0, ty = 0, step = -1;

    const progress = () => {
        const r = bx.getBoundingClientRect(), total = Math.max(1, bx.offsetHeight - innerHeight);
        return clamp(-r.top / total);
    };

    // ── WebGL setup (falls back to the CSS wipe if anything fails) ──
    function setupGL() {
        try {
            gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, alpha: false });
            if (!gl) return false;
            const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
            prog = gl.createProgram();
            gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
            gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
            gl.useProgram(prog);
            const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            [[imgB, 'uB', 0], [imgA, 'uA', 1]].forEach(([img, name, unit]) => {
                const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
                [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.uniform1i(gl.getUniformLocation(prog, name), unit);
            });
            uR = gl.getUniformLocation(prog, 'uR'); uRes = gl.getUniformLocation(prog, 'uRes');
            // where the rough opening and the floor line sit in the framing photo (set on the <section>)
            const hole = (bx.dataset.hole || '0,0,0,0').split(',').map(Number);
            gl.uniform4f(gl.getUniformLocation(prog, 'uHole'), hole[0], hole[1], hole[2], hole[3]);
            gl.uniform1f(gl.getUniformLocation(prog, 'uFloor'), +(bx.dataset.floor || 0));
            canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; bx.setAttribute('data-mode', 'css'); });
            return true;
        } catch (e) { gl = null; return false; }
    }
    function sizeGL() {
        if (!gl) return;
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const w = Math.round(card.clientWidth * dpr), h = Math.round(card.clientHeight * dpr);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        gl.uniform2f(uRes, w, h);
    }

    // ── Draw one frame from the current state ──
    function draw() {
        const p = shown;
        const r = manual !== null ? manual : ramp(p, 0.2, 0.78);
        // camera-like move: card swings from a deep three-quarter view to face you, then settles slightly past
        const swing = ease(p / 0.55), settle = ramp(p, 0.8, 1);
        const ry = -24 + 26 * swing + 6 * settle + tiltX * 6;
        const rx = 10 - 9 * swing + tiltY * -4;
        const z = -90 + 90 * swing;
        bx.style.setProperty('--ry', ry.toFixed(2) + 'deg');
        bx.style.setProperty('--rx', rx.toFixed(2) + 'deg');
        bx.style.setProperty('--z', z.toFixed(1) + 'px');
        bx.style.setProperty('--r', r.toFixed(4));
        bx.style.setProperty('--calls', (manual !== null ? ramp(r, .85, 1) : ramp(p, 0.8, 0.9)).toFixed(3));
        const s = r < 0.16 ? 0 : r < 0.62 ? 1 : 2;
        if (s !== step) { step = s; steps.forEach((li, i) => li.classList.toggle('is-on', i === s)); }
        if (gl) { gl.uniform1f(uR, r); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }

    function frame(now) {
        raf = 0;
        const dt = last ? Math.min(100, now - last) : 16; last = now;
        const k = 1 - Math.exp(-dt / 80), kt = 1 - Math.exp(-dt / 180);
        const d = target - shown;
        shown = Math.abs(d) < 0.0003 ? target : shown + d * k;
        tiltX += (tx - tiltX) * kt; tiltY += (ty - tiltY) * kt;
        if (Math.abs(tx - tiltX) + Math.abs(ty - tiltY) < 0.001) { tiltX = tx; tiltY = ty; }
        draw();
        if (shown !== target || tiltX !== tx || tiltY !== ty) kick(); else last = 0;
    }
    function kick() { if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(frame); }

    addEventListener('scroll', () => { target = progress(); if (manual !== null && !dragging) manual = null; kick(); }, { passive: true });
    addEventListener('resize', () => { sizeGL(); target = progress(); kick(); });
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) { sizeGL(); kick(); } }).observe(bx);
    reduce.addEventListener('change', () => { if (reduce.matches) { bx.setAttribute('data-mode', 'static'); bx.removeAttribute('style'); } });

    // Drag (mouse or touch) across the photo to scrub the transformation by hand
    let dragging = false;
    const scrub = e => { const b = card.getBoundingClientRect(); manual = clamp((e.clientX - b.left) / b.width); draw(); };
    card.addEventListener('pointerdown', e => { dragging = true; card.setPointerCapture(e.pointerId); scrub(e); });
    card.addEventListener('pointermove', e => {
        if (dragging) scrub(e);
        else if (fine) { const b = card.getBoundingClientRect(); tx = clamp((e.clientX - b.left) / b.width) * 2 - 1; ty = clamp((e.clientY - b.top) / b.height) * 2 - 1; kick(); }
    });
    const end = () => { dragging = false; };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
    card.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });

    const start = () => {
        bx.setAttribute('data-mode', setupGL() ? '3d' : 'css');
        sizeGL();
        target = shown = progress();
        draw();
        // Review/test hook (only with ?hh=3d): draw the current scroll position immediately
        if (/[?&]hh=3d\b/.test(location.search)) window.__beforeAfter = { sync() { manual = null; target = shown = progress(); draw(); return bx.style.getPropertyValue('--r'); } };
    };
    Promise.all([imgB, imgA].map(i => i.decode ? i.decode().catch(() => {}) : Promise.resolve())).then(start);
}
