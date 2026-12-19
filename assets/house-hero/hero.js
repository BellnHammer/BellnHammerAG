// "House of Possibilities": controller.
// Owns scroll progress, chapter UI, labels and fallbacks. The 3D scene (scene.js) and the
// timeline (story.js) are loaded only when this device gets the 3D version.
const hh = document.getElementById('hh');
const FORCE = /[?&]hh=3d\b/.test(location.search);   // review switch: keep 3D even if the speed check would fall back
if (hh) init();

const LABELS = [
    [['studs', 'Framing']],
    [['roof', 'Roofing'], ['siding', 'Siding'], ['windows', 'Windows & doors']],
    [['kitchen', 'Kitchen'], ['bath', 'Bathroom'], ['floor', 'Flooring & paint']],
    [['addition', 'Addition'], ['deck', 'Deck'], ['framing', 'Repairs']],
    null,
];

function goStatic(reason) {
    hh.setAttribute('data-mode', 'static');
    hh.classList.remove('is-ready');
    if (reason) console.info('[house-hero] static view:', reason);
}

async function init() {
    if (hh.getAttribute('data-mode') !== 'loading') return;   // static chosen before paint
    let story, sceneMod;
    try {
        [story, sceneMod] = await Promise.all([import('./story.js'), import('./scene.js')]);
    } catch (e) { return goStatic('3D files failed to load'); }

    const canvas = hh.querySelector('.hh-canvas');
    const stage = hh.querySelector('.hh-stage');
    let scene;
    try { scene = sceneMod.createScene(canvas, { lowPower: (navigator.hardwareConcurrency || 8) <= 4 }); }
    catch (e) { return goStatic('WebGL unavailable'); }
    canvas.addEventListener('webglcontextlost', () => { teardown(); goStatic('WebGL context lost'); });

    hh.setAttribute('data-mode', '3d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const panels = [...hh.querySelectorAll('.hh-panel')];
    const buttons = [...hh.querySelectorAll('.hh-chapters button')];
    const bar = hh.querySelector('.hh-progress span');
    const layer = hh.querySelector('.hh-labels');
    const labelEls = [0, 1, 2].map(() => {
        const d = document.createElement('div'); d.className = 'hh-label'; d.innerHTML = '<i></i><span></span>'; layer.appendChild(d); return d;
    });

    let target = 0, shown = 0, raf = 0, onScreen = true, chapter = -1, frames = 0, slow = 0, firstDrawn = false, alive = true;
    // pointer parallax (desktop mouse/trackpad only) and adaptive resolution
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
    let ptx = 0, pty = 0, psx = 0, psy = 0, quality = 1, slowRun = 0, fastRun = 0, lastDusk = -1;

    const total = () => Math.max(1, hh.offsetHeight - innerHeight);
    const progress = () => Math.min(1, Math.max(0, -hh.getBoundingClientRect().top / total()));

    function resize() {
        if (innerWidth < 900) { teardown(); return goStatic('narrow screen'); }
        scene.resize(stage.clientWidth, stage.clientHeight, { shift: 0.14, fitAspect: 1.6 });
        draw();
    }

    function setChapter(i) {
        if (i === chapter) return;
        chapter = i;
        panels.forEach((p, k) => {
            const on = k === i;
            p.classList.toggle('is-active', on);
            if (on) p.removeAttribute('inert'); else p.setAttribute('inert', '');
        });
        buttons.forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
        const set = LABELS[i];
        labelEls.forEach((el, k) => { el.querySelector('span').textContent = set && set[k] ? set[k][1] : ''; });
    }

    function draw() {
        if (!alive) return;
        const t0 = performance.now();
        const s = story.stateAt(shown);
        scene.setPointer(psx, psy);
        scene.setState(s);
        scene.render();
        if (Math.abs(s.dusk - lastDusk) > 0.002) { lastDusk = s.dusk; hh.style.setProperty('--hh-dusk', s.dusk.toFixed(3)); }
        setChapter(s.chapter);
        bar.style.transform = `scaleX(${s.p})`;
        const set = LABELS[s.chapter], op = set ? s.labels[s.chapter] : 0;
        labelEls.forEach((el, k) => {
            if (!set || !set[k] || op < 0.01) { el.style.opacity = 0; return; }
            const pt = scene.project(set[k][0]);
            el.style.opacity = pt.visible ? op : 0;
            el.style.transform = `translate(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px)`;
        });
        if (!firstDrawn) { firstDrawn = true; requestAnimationFrame(() => hh.classList.add('is-ready')); }
        // Performance guard: if this device can't keep up, fall back to the static version.
        if (frames < 40 && !FORCE) { frames++; if (performance.now() - t0 > 45) slow++; if (frames === 40 && slow > 24) { teardown(); goStatic('device too slow'); } }
    }

    let last = 0;
    function frame(now) {
        raf = 0;
        const dt = last ? Math.min(250, now - last) : 16; last = now;
        const d = target - shown;
        // time-based easing (about 0.1 s to settle), so it feels the same at any frame rate and
        // keeps up with fast two-finger trackpad scrolling instead of trailing behind it
        const k = 1 - Math.exp(-dt / 70);
        shown = Math.abs(d) < 0.0003 || reduce.matches ? target : shown + d * k;
        const ex = ptx - psx, ey = pty - psy, kp = 1 - Math.exp(-dt / 220);
        if (Math.abs(ex) + Math.abs(ey) < 0.002) { psx = ptx; psy = pty; } else { psx += ex * kp; psy += ey * kp; }
        draw();
        adapt(dt);
        if (shown !== target || psx !== ptx || psy !== pty) kick(); else last = 0;
    }
    // Adaptive resolution: if frames are consistently slow while animating, render fewer pixels
    function adapt(dt) {
        if (dt >= 250) return;
        if (dt > 26) { slowRun++; fastRun = 0; } else if (dt < 14) { fastRun++; slowRun = 0; } else { slowRun = Math.max(0, slowRun - 1); }
        if (slowRun > 18 && quality > 0.6) { quality = Math.max(0.6, quality - 0.15); slowRun = 0; if (scene.setQuality(quality)) draw(); }
        else if (fastRun > 120 && quality < 1) { quality = Math.min(1, quality + 0.1); fastRun = 0; scene.setQuality(quality); }
    }
    function kick() { if (!raf && onScreen && !document.hidden && alive) raf = requestAnimationFrame(frame); }
    const onScroll = () => { target = progress(); kick(); };

    // Chapter buttons jump the page scroll to that chapter (native scrolling; nothing is intercepted)
    buttons.forEach((b, i) => b.addEventListener('click', () => {
        const top = hh.getBoundingClientRect().top + scrollY + story.CHAPTERS[i].focus * total();
        scrollTo({ top, behavior: reduce.matches ? 'auto' : 'smooth' });
    }));
    hh.querySelector('.hh-skip').addEventListener('click', e => {
        e.preventDefault();
        const after = document.getElementById('after-hero');
        scrollTo({ top: after.getBoundingClientRect().top + scrollY - 10, behavior: 'instant' });
        after.focus({ preventScroll: true });
    });

    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) kick(); });
    io.observe(hh);
    const onVis = () => { if (!document.hidden) kick(); };
    const onMotion = () => { if (reduce.matches) { teardown(); goStatic('reduced motion turned on'); } };
    const onPointer = e => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        ptx = (e.clientX / innerWidth - 0.5) * 2; pty = (e.clientY / innerHeight - 0.5) * 2; kick();
    };
    const onLeave = () => { ptx = pty = 0; kick(); };
    if (finePointer && !reduce.matches) { stage.addEventListener('pointermove', onPointer, { passive: true }); stage.addEventListener('pointerleave', onLeave); }
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVis);
    reduce.addEventListener('change', onMotion);
    addEventListener('pagehide', teardown);

    function teardown() {
        if (!alive) return;
        alive = false;
        if (raf) cancelAnimationFrame(raf);
        removeEventListener('scroll', onScroll);
        stage.removeEventListener('pointermove', onPointer);
        stage.removeEventListener('pointerleave', onLeave);
        hh.style.removeProperty('--hh-dusk');
        removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', onVis);
        reduce.removeEventListener('change', onMotion);
        io.disconnect();
        labelEls.forEach(el => el.remove());
        panels.forEach(p => { p.removeAttribute('inert'); });
        try { scene.dispose(); } catch (e) { /* already gone */ }
    }

    // Review/test hook (only with ?hh=3d): draw the current scroll position immediately
    if (FORCE) window.__houseHero = { sync() { target = shown = progress(); draw(); return { p: shown, chapter }; } };

    target = shown = progress();
    resize();
}
