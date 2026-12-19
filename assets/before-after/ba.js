// Before & After (experiment): the framing photo is cut into stud-width strips that flip over in 3D,
// left to right, as you scroll. The back of every strip is the finished room. Drag across to scrub by hand.
const bx = document.querySelector('.bx');
if (bx && bx.getAttribute('data-mode') !== 'static') init();

function clamp(v, a = 0, b = 1) { return Math.min(b, Math.max(a, v)); }
function ease(t) { t = clamp(t); return t * t * (3 - 2 * t); }
function ramp(p, a, b) { return ease((p - a) / (b - a)); }

function init() {
    const card = bx.querySelector('.bx-card');
    const holder = bx.querySelector('.bx-strips');
    const srcB = bx.querySelector('.bx-before').getAttribute('src');
    const srcA = bx.querySelector('.bx-after').getAttribute('src');
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');

    // Build the strips: each one shows its own slice of both photos
    const N = innerWidth < 900 ? 9 : 14;
    const strips = [];
    for (let i = 0; i < N; i++) {
        const el = document.createElement('div');
        el.className = 'bx-strip';
        el.style.left = `calc(${(i / N) * 100}% - 0.5px)`;
        el.style.width = `calc(${100 / N}% + 1px)`;
        const pos = `${(i / (N - 1)) * 100}% 0`, size = `${N * 100}% 100%`;
        el.innerHTML = `<div class="bx-face" style="background-image:url('${srcB}');background-size:${size};background-position:${pos}"></div>` +
            `<div class="bx-edge"></div>` +
            `<div class="bx-face is-back" style="background-image:url('${srcA}');background-size:${size};background-position:${pos}"></div>`;
        holder.appendChild(el);
        strips.push({ el, front: el.children[0], edge: el.children[1], back: el.children[2] });
    }

    let target = 0, shown = 0, manual = null, raf = 0, last = 0, onScreen = false, dragging = false;
    let tx = 0, ty = 0, tiltX = 0, tiltY = 0, done = false;

    const progress = () => {
        const r = bx.getBoundingClientRect(), total = Math.max(1, bx.offsetHeight - innerHeight);
        return clamp(-r.top / total);
    };

    function draw() {
        const p = shown;
        const r = manual !== null ? manual : ramp(p, 0.16, 0.84);
        const enter = ease(p / 0.16);
        bx.style.setProperty('--rx', (10 * (1 - enter) - tiltY * 3).toFixed(2) + 'deg');
        bx.style.setProperty('--ry', (tiltX * 5).toFixed(2) + 'deg');
        bx.style.setProperty('--r', r.toFixed(4));
        const spread = 0.9;
        strips.forEach((s, i) => {
            const t = ease(r * (1 + spread) - spread * (i / (N - 1)));
            const lift = Math.sin(t * Math.PI);
            s.el.style.transform = `translateZ(${(lift * 46).toFixed(1)}px) rotateY(${(180 * t).toFixed(2)}deg)`;
            s.front.style.setProperty('--shade', (lift * 0.55).toFixed(3));
            s.back.style.setProperty('--shade', (lift * 0.4).toFixed(3));
            s.edge.style.opacity = lift > 0.02 ? 1 : 0;   // only show the board edge while a strip is turning
        });
        const d = r > 0.97;
        if (d !== done) { done = d; bx.classList.toggle('is-done', d); }
    }

    function frame(now) {
        raf = 0;
        const dt = last ? Math.min(100, now - last) : 16; last = now;
        const k = 1 - Math.exp(-dt / 80), kt = 1 - Math.exp(-dt / 180);
        const dlt = target - shown;
        shown = Math.abs(dlt) < 0.0003 ? target : shown + dlt * k;
        tiltX += (tx - tiltX) * kt; tiltY += (ty - tiltY) * kt;
        if (Math.abs(tx - tiltX) + Math.abs(ty - tiltY) < 0.001) { tiltX = tx; tiltY = ty; }
        draw();
        if (shown !== target || tiltX !== tx || tiltY !== ty) kick(); else last = 0;
    }
    function kick() { if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(frame); }

    addEventListener('scroll', () => { target = progress(); if (manual !== null && !dragging) manual = null; kick(); }, { passive: true });
    addEventListener('resize', () => { target = progress(); kick(); });
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) kick(); }).observe(bx);
    reduce.addEventListener('change', () => { if (reduce.matches) { bx.setAttribute('data-mode', 'static'); bx.removeAttribute('style'); holder.innerHTML = ''; } });

    // Drag across the photo to flip the strips by hand
    const scrub = e => { const b = card.getBoundingClientRect(); manual = clamp((e.clientX - b.left) / b.width * 1.1 - 0.05); draw(); };
    card.addEventListener('pointerdown', e => { dragging = true; card.setPointerCapture(e.pointerId); scrub(e); });
    card.addEventListener('pointermove', e => {
        if (dragging) return scrub(e);
        if (!fine) return;
        const b = card.getBoundingClientRect();
        tx = clamp((e.clientX - b.left) / b.width) * 2 - 1; ty = clamp((e.clientY - b.top) / b.height) * 2 - 1; kick();
    });
    const end = () => { dragging = false; };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
    card.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });

    bx.setAttribute('data-mode', '3d');
    target = shown = progress();
    draw();
    // Review/test hook (only with ?hh=3d): draw the current scroll position immediately
    if (/[?&]hh=3d\b/.test(location.search)) window.__beforeAfter = { sync() { manual = null; target = shown = progress(); draw(); return bx.style.getPropertyValue('--r'); } };
}
