// "House of Possibilities": the 3D house.
// Builds one consistent procedural Pacific Northwest home (real geometry, no downloaded model)
// and applies a state object from story.js. Rendering is on demand: the controller calls render().
// Shadows are only recomputed when something that casts them actually moves (not on camera moves).
import * as THREE from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

const COL = {
    siding: '#bdb8ad', wrap: '#d9d8d2', trim: '#23211f', frame: '#1c1b1a', copper: '#be7258', gold: '#c9a96e',
    roof: '#34373a', felt: '#2b2a29', cedar: '#8e6244', concrete: '#c9c3b8', plinth: '#2a2723', osb: '#b99a68',
    drywall: '#d6d3cc', paint: '#d9cbb2', cabinet: '#e3ddd1', quartz: '#efebe4', floor: '#c49a6c', tile: '#e8e6e1',
};

// Seeded random so the trees and textures look the same on every visit
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ── Procedural textures (canvas, no downloads) ──
function canvasTex(size, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
}
function noise(g, s, n, alpha) {
    for (let i = 0; i < n; i++) {
        g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * alpha})`;
        g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2, 1 + rnd() * 2);
    }
}
const TEX = {
    lap: () => canvasTex(512, (g, s) => {           // fiber-cement lap siding, 6 courses per tile
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
        const h = s / 6;
        for (let i = 0; i < 6; i++) {
            const y = i * h, gr = g.createLinearGradient(0, y, 0, y + h);
            gr.addColorStop(0, '#f4f4f2'); gr.addColorStop(.82, '#e6e5e1'); gr.addColorStop(.9, '#bdbbb5'); gr.addColorStop(1, '#8f8d88');
            g.fillStyle = gr; g.fillRect(0, y, s, h);
        }
        noise(g, s, 2500, .05);
    }),
    seam: () => canvasTex(256, (g, s) => {          // standing-seam metal roof panels
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
        for (let x = 0; x < s; x += s / 2) {
            const gr = g.createLinearGradient(x, 0, x + s / 2, 0);
            gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(.5, '#ffffff'); gr.addColorStop(1, '#e4e4e4');
            g.fillStyle = gr; g.fillRect(x, 0, s / 2, s);
        }
        noise(g, s, 800, .04);
    }),
    course: () => canvasTex(128, (g, s) => {        // a single lap-siding course (one board)
        const gr = g.createLinearGradient(0, 0, 0, s);
        gr.addColorStop(0, '#8f8d88'); gr.addColorStop(.1, '#bdbbb5'); gr.addColorStop(.18, '#e6e5e1'); gr.addColorStop(1, '#f4f4f2');
        g.fillStyle = gr; g.fillRect(0, 0, s, s); noise(g, s, 600, .05);
    }),
    felt: () => canvasTex(256, (g, s) => {          // roofing underlayment with printed lap lines
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
        noise(g, s, 3000, .12);
        g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < s; y += s / 3) g.fillRect(0, y, s, 2);
        g.fillStyle = 'rgba(255,255,255,.25)'; for (let y = s / 6; y < s; y += s / 3) g.fillRect(0, y, s, 1);
    }),
    cedar: () => canvasTex(512, (g, s) => {         // cedar boards, warm and varied
        const n = 6, h = s / n;
        for (let i = 0; i < n; i++) {
            const l = 0.86 + rnd() * .2;
            g.fillStyle = `rgb(${255 * l | 0},${238 * l | 0},${222 * l | 0})`; g.fillRect(0, i * h, s, h);
            for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(120,70,40,${rnd() * .12})`; g.fillRect(0, i * h + rnd() * h, s, 1); }
            g.fillStyle = 'rgba(60,35,20,.45)'; g.fillRect(0, i * h, s, 2);
        }
    }),
    planks: () => canvasTex(512, (g, s) => {        // oak floor planks
        const n = 8, h = s / n;
        for (let i = 0; i < n; i++) {
            const l = 0.85 + rnd() * .2;
            g.fillStyle = `rgb(${255 * l | 0},${240 * l | 0},${225 * l | 0})`; g.fillRect(0, i * h, s, h);
            for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(110,70,40,${rnd() * .1})`; g.fillRect(0, i * h + rnd() * h, s, 1); }
            g.fillStyle = 'rgba(70,45,25,.5)'; g.fillRect(0, i * h, s, 2);
            const j = rnd() * s; g.fillRect(j, i * h, 2, h);
        }
    }),
    tile: () => canvasTex(256, (g, s) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
        g.fillStyle = '#c8c6c0';
        for (let i = 0; i <= 8; i++) { g.fillRect(i * s / 8 - 1, 0, 2, s); g.fillRect(0, i * s / 8 - 1, s, 2); }
    }),
    cabinet: () => canvasTex(256, (g, s) => {       // shaker-style door lines
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
        g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3;
        g.strokeRect(4, 4, s / 2 - 8, s - 8); g.strokeRect(s / 2 + 4, 4, s / 2 - 8, s - 8);
        g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2;
        g.strokeRect(22, 22, s / 2 - 44, s - 44); g.strokeRect(s / 2 + 22, 22, s / 2 - 44, s - 44);
    }),
    grass: () => canvasTex(512, (g, s) => {         // mown lawn: mottled base plus thousands of short blades
        g.fillStyle = '#4b5b39'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 70; i++) {
            const x = rnd() * s, y = rnd() * s, r = 20 + rnd() * 60;
            const gr = g.createRadialGradient(x, y, 0, x, y, r);
            const c = rnd() < .5 ? '86,104,62' : '58,72,44';
            gr.addColorStop(0, `rgba(${c},.35)`); gr.addColorStop(1, `rgba(${c},0)`);
            g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
        const tones = ['#5f7445', '#3c4c2f', '#6d7f4e', '#475a36', '#7a8a58'];
        g.lineWidth = 1;
        for (let i = 0; i < 9000; i++) {
            const x = rnd() * s, y = rnd() * s, l = 2 + rnd() * 4, a = -Math.PI / 2 + (rnd() - .5) * .9;
            g.strokeStyle = tones[i % tones.length]; g.globalAlpha = .35 + rnd() * .5;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
        }
        g.globalAlpha = 1;
    }),
    mulch: () => canvasTex(256, (g, s) => {
        g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 2500; i++) {
            g.fillStyle = ['#4d3726', '#2a1d14', '#5c4330', '#33251a'][i % 4];
            g.save(); g.translate(rnd() * s, rnd() * s); g.rotate(rnd() * Math.PI); g.fillRect(-3, -1, 6 + rnd() * 4, 2); g.restore();
        }
    }),
    grain: (base, amt) => canvasTex(256, (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); noise(g, s, 5000, amt); }),
    // soft contact shadow ("ambient occlusion" under objects): a blurred dark rectangle or disc
    blob: (round) => canvasTex(256, (g, s) => {
        g.clearRect(0, 0, s, s);
        if (round) {
            const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(.55, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = gr; g.fillRect(0, 0, s, s);
        } else {
            g.filter = 'blur(14px)'; g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(s * .16, s * .16, s * .68, s * .68); g.filter = 'none';
        }
    }),
};

// UVs in world-ish units so textures line up across separate pieces of the same surface.
function worldUV(geo, scale) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        let u, v;
        if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
        else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
        else { u = p.getX(i); v = p.getY(i); }
        uv.setXY(i, u / scale, v / scale);
    }
    uv.needsUpdate = true;
    return geo;
}

const clamp01 = v => Math.min(1, Math.max(0, v));
const ease = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
// staggered sub-progress: item i of n, given overall t, with "spread" (0..1) of overlap
const stag = (t, i, n, spread = 0.6) => ease(t * (1 + spread) - spread * (n > 1 ? i / (n - 1) : 0));

export function createScene(canvas, opts = {}) {
    seed = 7;
    const low = !!opts.lowPower;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.capture });
    const maxDpr = Math.min(window.devicePixelRatio || 1, low ? 1 : 1.5);
    let dpr = maxDpr;
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;           // updated by hand when something moves
    let shadowDirty = true;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.5;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);

    // ── Lights: warm late-day sun, soft sky fill ──
    const hemi = new THREE.HemisphereLight('#f3efe6', '#34322b', 0.8);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#ffdcb0', 3.2);
    sun.position.set(9, 17, 12.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 60 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
    scene.add(sun);
    const SUN_DAY = new THREE.Vector3(9, 17, 12.5), SUN_DUSK = new THREE.Vector3(-14, 7.5, 9);
    const cSunDay = new THREE.Color('#ffdcb0'), cSunDusk = new THREE.Color('#ff9a5c');
    const cSkyDay = new THREE.Color('#f3efe6'), cSkyDusk = new THREE.Color('#7f8fb8');

    // ── Materials ──
    const owned = [];
    const tex = t => (owned.push(t), t);
    const std = (o) => { const m = new THREE.MeshStandardMaterial(o); owned.push(m); return m; };
    const M = {
        siding: std({ color: COL.siding, map: tex(TEX.lap()), roughness: .86 }),
        board: std({ color: COL.siding, map: tex(TEX.course()), roughness: .86 }),
        wrap: std({ color: COL.wrap, roughness: .9 }),
        trim: std({ color: COL.trim, roughness: .6 }),
        gutter: std({ color: '#2a2928', roughness: .4, metalness: .5 }),
        frame: std({ color: COL.frame, roughness: .45, metalness: .2 }),
        glass: std({ color: '#2a3a42', roughness: .05, metalness: .85, transparent: true, opacity: .62, emissive: '#ffb25e', emissiveIntensity: 0 }),
        roof: std({ color: COL.roof, map: tex(TEX.seam()), roughness: .42, metalness: .55 }),
        felt: std({ color: COL.felt, map: tex(TEX.felt()), roughness: .95 }),
        cedar: std({ color: COL.cedar, map: tex(TEX.cedar()), roughness: .75 }),
        concrete: std({ color: COL.concrete, map: tex(TEX.grain('#ffffff', .07)), roughness: .95 }),
        plinth: std({ color: COL.plinth, roughness: .9 }),
        lawn: std({ color: '#d8dccd', map: tex(TEX.grass()), roughness: 1 }),
        mulch: std({ color: '#ffffff', map: tex(TEX.mulch()), roughness: 1 }),
        osb: std({ color: COL.osb, map: tex(TEX.grain('#ffffff', .25)), roughness: .95 }),
        stud: std({ color: '#d2b48a', roughness: .85 }),
        joist: std({ color: '#a88a62', roughness: .9 }),
        paintWall: std({ color: COL.paint, roughness: .9 }),
        lining: std({ color: '#e7e2d8', roughness: .92 }),
        cabinet: std({ color: COL.cabinet, map: tex(TEX.cabinet()), roughness: .6 }),
        quartz: std({ color: COL.quartz, roughness: .28 }),
        floor: std({ color: COL.floor, map: tex(TEX.planks()), roughness: .55 }),
        tile: std({ color: COL.tile, map: tex(TEX.tile()), roughness: .35 }),
        dark: std({ color: '#1e1e1e', roughness: .5, metalness: .3 }),
        appliance: std({ color: '#9a9b9a', roughness: .35, metalness: .7 }),
        bark: std({ color: '#4a3526', roughness: 1 }),
        needle: std({ color: '#ffffff', roughness: .92, flatShading: true }),
        shrub: std({ color: '#ffffff', roughness: .95 }),
        lamp: std({ color: '#ffd9a0', emissive: '#ffb866', emissiveIntensity: 0 }),
        mirror: std({ color: '#9fb0b8', roughness: .04, metalness: 1 }),
        cavity: std({ color: '#5f574c', roughness: 1 }),
    };
    M.addSiding = M.siding.clone(); owned.push(M.addSiding);
    M.deck = M.cedar.clone(); owned.push(M.deck);
    M.vanity = M.cedar.clone(); owned.push(M.vanity);
    const blobSq = tex(TEX.blob(false)), blobRound = tex(TEX.blob(true));
    const aoMat = (t, o) => { const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: o, color: '#000000' }); owned.push(m); return m; };
    const AO_SQ = aoMat(blobSq, .55), AO_RD = aoMat(blobRound, .5);

    const UVS = new Map([[M.siding, 1.08], [M.addSiding, 1.08], [M.roof, 1], [M.felt, 1.4], [M.cedar, .9], [M.deck, .9], [M.vanity, .9],
        [M.concrete, 3], [M.lawn, 3.2], [M.mulch, 1.2], [M.osb, 1.2], [M.floor, 1.6], [M.tile, .8], [M.cabinet, .9]]);

    // box from min corner to max corner, already in place (so world-space UVs line up)
    function box(mat, x0, y0, z0, x1, y1, z1, parent) {
        [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)]; [y0, y1] = [Math.min(y0, y1), Math.max(y0, y1)]; [z0, z1] = [Math.min(z0, z1), Math.max(z0, z1)];
        const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
        g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        if (UVS.has(mat)) worldUV(g, UVS.get(mat));
        const m = new THREE.Mesh(g, mat);
        (parent || root).add(m);
        return m;
    }
    // Same as box(), but the mesh origin sits at a chosen pivot so it can grow/scale in place.
    function piece(mat, x0, y0, z0, x1, y1, z1, parent, pivot = 'base') {
        const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
        g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        if (UVS.has(mat)) worldUV(g, UVS.get(mat));
        const px = pivot === 'left' ? x0 : pivot === 'right' ? x1 : (x0 + x1) / 2;
        const py = y0, pz = (z0 + z1) / 2;
        g.translate(-px, -py, -pz);
        const m = new THREE.Mesh(g, mat);
        m.position.set(px, py, pz);
        (parent || root).add(m);
        return m;
    }
    function ao(mat, x, y, z, w, d, parent) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
        m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 1;
        m.userData.noShadow = true;
        (parent || root).add(m);
        return m;
    }

    // A wall in local coords: x 0..w, y a..b, outer face at z=0 facing +z, thickness t.
    // Openings get dark frames and glass (windows) or a cedar door.
    function wall(parent, w, a, b, openings = [], mat = M.siding, t = 0.16, zo = 0) {
        const xs = [0, w];
        openings.forEach(o => xs.push(o.x, o.x + o.w));
        const sx = [...new Set(xs.map(v => +v.toFixed(4)))].filter(v => v >= 0 && v <= w).sort((p, q) => p - q);
        for (let i = 0; i < sx.length - 1; i++) {
            const xa = sx[i], xb = sx[i + 1];
            const holes = openings.filter(o => o.x <= xa + 1e-4 && o.x + o.w >= xb - 1e-4).map(o => [o.y, o.y + o.h]).sort((p, q) => p[0] - q[0]);
            let y = a;
            for (const [h0, h1] of holes) { if (h0 > y) box(mat, xa, y, zo - t, xb, Math.min(h0, b), zo, parent); y = Math.max(y, h1); }
            if (y < b) box(mat, xa, y, zo - t, xb, b, zo, parent);
        }
        if (mat === M.lining || mat === M.osb) return;
        openings.forEach(o => {
            const f = 0.07, d = 0.12, z0 = -0.09, z1 = z0 + d;
            box(M.frame, o.x - f, o.y - f, z0, o.x + o.w + f, o.y, z1, parent);
            box(M.frame, o.x - f, o.y + o.h, z0, o.x + o.w + f, o.y + o.h + f, z1, parent);
            box(M.frame, o.x - f, o.y, z0, o.x, o.y + o.h, z1, parent);
            box(M.frame, o.x + o.w, o.y, z0, o.x + o.w + f, o.y + o.h, z1, parent);
            box(M.trim, o.x - f - .03, o.y + o.h + f, -0.02, o.x + o.w + f + .03, o.y + o.h + f + .09, 0.06, parent); // head trim
            if (o.door) {
                box(M.cedar, o.x, o.y, -0.1, o.x + o.w, o.y + o.h, -0.05, parent);
                box(M.glass, o.x + o.w * .62, o.y + .25, -0.049, o.x + o.w * .86, o.y + o.h - .3, -0.045, parent);
                box(M.appliance, o.x + o.w * .12, o.y + 1.0, -0.05, o.x + o.w * .16, o.y + 1.2, 0.0, parent);  // handle
            } else {
                box(M.glass, o.x, o.y, -0.07, o.x + o.w, o.y + o.h, -0.06, parent);
                if (o.mullion) box(M.frame, o.x + o.w / 2 - .025, o.y, -0.08, o.x + o.w / 2 + .025, o.y + o.h, -0.04, parent);
                if (o.slider) box(M.frame, o.x + o.w / 2 - .03, o.y, -0.08, o.x + o.w / 2 + .03, o.y + o.h, -0.04, parent);
                box(M.trim, o.x - f - .03, o.y - f - .04, -0.02, o.x + o.w + f + .03, o.y - f, 0.07, parent); // sill
            }
        });
    }
    // Stud framing inside a wall (2x6 @ 16" o.c., plates, king/jack studs, headers, sills) as one instanced mesh,
    // plus a plywood sheathing skin. Revealed bare at the top of the page, then covered as the house builds.
    const unitBox = new THREE.BoxGeometry(1, 1, 1), dmy = new THREE.Object3D();
    function frameWall(parent, w, ops, ranges, sheath = true) {
        const bx = [];
        const add = (x0, y0, x1, y1) => { if (x1 - x0 > .005 && y1 - y0 > .005) bx.push([x0, y0, x1, y1]); };
        ranges.forEach(([a, b]) => {
            const os = ops.filter(o => o.y < b && o.y + o.h > a);
            add(0, a, w, a + .04); add(0, b - .08, w, b);                               // bottom plate, double top plate
            const xs = []; for (let x = 0; x < w - .04; x += 0.406) xs.push(x); xs.push(w - .04);
            xs.forEach(x => {
                const o = os.find(o => x + .04 > o.x - .04 && x < o.x + o.w + .04);
                if (!o) return add(x, a + .04, x + .04, b - .08);
                if (o.y > a + .1) add(x, a + .04, x + .04, o.y - .04);                    // cripple below
                if (o.y + o.h + .2 < b - .08) add(x, o.y + o.h + .2, x + .04, b - .08);  // cripple above
            });
            os.forEach(o => {
                add(o.x - .08, a + .04, o.x - .04, b - .08); add(o.x + o.w + .04, a + .04, o.x + o.w + .08, b - .08); // king studs
                add(o.x - .04, a + .04, o.x, Math.min(b - .08, o.y + o.h)); add(o.x + o.w, a + .04, o.x + o.w + .04, Math.min(b - .08, o.y + o.h)); // jacks
                if (o.y + o.h < b - .08) add(o.x - .04, o.y + o.h, o.x + o.w + .04, Math.min(b - .08, o.y + o.h + .2)); // header
                if (o.y > a + .1) add(o.x, o.y - .04, o.x + o.w, o.y);                    // sill
            });
            if (sheath) wall(parent, w, a, b, os.map(o => ({ x: o.x, y: Math.max(a, o.y), w: o.w, h: Math.min(b, o.y + o.h) - Math.max(a, o.y) })), M.osb, 0.012, -0.03);
        });
        const im = new THREE.InstancedMesh(unitBox, M.stud, bx.length);
        bx.forEach(([x0, y0, x1, y1], i) => {
            dmy.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.1); dmy.quaternion.identity(); dmy.scale.set(x1 - x0, y1 - y0, 0.13);
            dmy.updateMatrix(); im.setMatrixAt(i, dmy.matrix);
        });
        parent.add(im);
        return im;
    }
    function placed(x, y, z, ry = 0, parent = house) {
        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g;
    }

    const root = new THREE.Group(); scene.add(root);
    const house = new THREE.Group(); root.add(house);

    // Dimensions (metres). Main house: x -5..5, z -4..4, two storeys, gable roof with ridge along x.
    const Y0 = 0.55, L1 = 3.0, SLAB = 0.25, L2 = 2.75, EAVE = Y0 + L1 + SLAB + L2, RISE = 2.2;
    const Ymid = Y0 + L1 + SLAB / 2;                 // where ground- and upper-storey wall panels meet
    const F1 = Y0 + 0.04, F2 = Y0 + L1 + SLAB + 0.03; // finished floor levels
    const GROUND = 0.42;

    // ── Site plinth, lawn, beds, path ──
    box(M.plinth, -13, 0, -9, 13.5, 0.38, 9.4);
    box(M.lawn, -12.8, 0.38, -8.8, 13.3, GROUND, 9.2);
    box(M.concrete, -5.1, GROUND, -4.1, 5.1, Y0, 4.1);                  // foundation stem
    // planting beds along the front, either side of the entry
    box(M.mulch, -5.0, GROUND, 4.15, -0.05, GROUND + .03, 5.25);
    box(M.mulch, 2.25, GROUND, 4.15, 5.0, GROUND + .03, 5.25);
    box(M.trim, -5.0, GROUND, 5.25, -0.05, GROUND + .06, 5.3); box(M.trim, 2.25, GROUND, 5.25, 5.0, GROUND + .06, 5.3); // edging
    for (let i = 0; i < 5; i++) box(M.concrete, 0.45, GROUND, 5.6 + i * 0.75, 1.75, GROUND + .03, 6.1 + i * 0.75); // stepping pavers
    ao(AO_SQ, 0, GROUND + .005, 0, 12.4, 10.2);                                       // house contact shadow

    // ── Trees: Douglas-fir style, many drooping branch tufts on a trunk (instanced, one draw call) ──
    const cone = new THREE.ConeGeometry(0.5, 1, 5, 1); cone.translate(0, 0.5, 0);
    const trees = [[-11, -6.6, 7.6], [11.6, -6.9, 6.6], [-12.1, -2.2, 5.4], [12.3, -2.6, 5.8], [-8.6, -7.9, 6.2], [9.0, -8.1, 5.2], [12.4, 3.4, 4.4]];
    const tufts = [];
    trees.forEach(([x, z, h]) => {
        const tiers = Math.round(h * 2.1);
        for (let i = 0; i < tiers; i++) {
            const t = i / (tiers - 1), y = GROUND + h * (0.16 + 0.8 * t), r = h * (0.25 - 0.2 * t) * (0.85 + rnd() * .3);
            const k = Math.max(5, Math.round(11 - 5 * t));
            for (let j = 0; j < k; j++) {
                const a = (j / k) * Math.PI * 2 + rnd() * .7 + i * 1.7, droop = 0.35 + rnd() * .3;
                tufts.push({ x, y, z, a, droop, len: r * (0.85 + rnd() * .4), th: r * (0.6 + rnd() * .25), shade: rnd() });
            }
        }
        // crown fill so the tree never looks see-through
        tufts.push({ x, y: GROUND + h * 0.2, z, a: 0, droop: -Math.PI / 2, len: h * 0.84, th: h * 0.16, shade: .05, up: true });
    });
    const needles = new THREE.InstancedMesh(cone, M.needle, tufts.length);
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), col = new THREE.Color();
    const darkFir = new THREE.Color('#1b2c20'), lightFir = new THREE.Color('#2f4a33');
    tufts.forEach((tf, i) => {
        if (tf.up) { dmy.position.set(tf.x, tf.y, tf.z); dmy.quaternion.identity(); dmy.scale.set(tf.th * 2, tf.len, tf.th * 2); }
        else {
            dir.set(Math.cos(tf.a) * Math.cos(tf.droop), -Math.sin(tf.droop), Math.sin(tf.a) * Math.cos(tf.droop)).normalize();
            dmy.position.set(tf.x, tf.y, tf.z); dmy.quaternion.setFromUnitVectors(up, dir); dmy.scale.set(tf.th, tf.len, tf.th * .7);
        }
        dmy.updateMatrix(); needles.setMatrixAt(i, dmy.matrix);
        needles.setColorAt(i, col.copy(darkFir).lerp(lightFir, tf.shade * .8));
    });
    root.add(needles);
    const trunkGeo = new THREE.CylinderGeometry(.09, .2, 1, 7); trunkGeo.translate(0, .5, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, M.bark, trees.length);
    trees.forEach(([x, z, h], i) => { dmy.position.set(x, GROUND, z); dmy.quaternion.identity(); dmy.scale.set(1, h * .9, 1); dmy.updateMatrix(); trunks.setMatrixAt(i, dmy.matrix); ao(AO_RD, x, GROUND + .006, z, h * .45, h * .45); });
    root.add(trunks);

    // ── Shrubs: lumpy, slightly noisy foliage balls in the beds ──
    const shrubGeos = [0, 1, 2].map(() => {
        const g = new THREE.IcosahedronGeometry(0.42, 4), p = g.attributes.position, v = new THREE.Vector3();
        const off = rnd() * 10; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 0.86 + 0.14 * Math.sin(v.x * 9 + off) * Math.sin(v.y * 11 + off * 2) + 0.06 * Math.sin(v.z * 23 + off); p.setXYZ(i, v.x * n, v.y * n, v.z * n); }
        // smooth, rounded shading: normals point out from the centre (the geometry is non-indexed)
        const nr = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); nr.setXYZ(i, v.x, v.y, v.z); }
        nr.needsUpdate = true; return g;
    });
    const shrubCol = ['#2c4428', '#355230', '#3d5a2f', '#2a3f2c'];
    [[-4.3, 4.7], [-3.25, 4.8], [-2.2, 4.65], [-1.1, 4.75], [2.8, 4.7], [3.8, 4.8], [4.6, 4.65], [6.2, 2.6], [8.9, 2.7], [-10.0, 1.6], [-10.6, 0.6]].forEach(([x, z], i) => {
        const m = new THREE.Mesh(shrubGeos[i % 3], M.shrub.clone()); owned.push(m.material);
        m.material.color.set(shrubCol[i % 4]);
        const s = 0.85 + rnd() * .35; m.scale.set(s * 1.1, s * .78, s); m.position.set(x, GROUND + .26 * s, z); m.rotation.y = rnd() * 6;
        root.add(m); ao(AO_RD, x, GROUND + .04, z, 1.3 * s, 1.3 * s);
    });
    // Fence (secondary): back-left corner of the lot
    for (let x = -12.5; x <= -4.9; x += 1.9) box(M.trim, x - .05, GROUND, -8.5, x + .05, 2.0, -8.4);
    box(M.cedar, -12.5, .55, -8.47, -4.9, 1.95, -8.42);

    // ── Main house walls ──
    // Front (z = +4). Left half is the cutaway; right half has the covered entry.
    const cutL1 = placed(-5, Y0, 4), cutL2 = placed(-5, Y0, 4);
    wall(cutL1, 4.5, 0, Ymid - Y0, [{ x: 1.0, y: 0.95, w: 2.5, h: 1.5, mullion: true }]);
    wall(cutL2, 4.5, Ymid - Y0, EAVE - Y0, [{ x: 1.4, y: 4.45, w: 1.2, h: 0.9 }]);
    frameWall(cutL1, 4.5, [{ x: 1.0, y: 0.95, w: 2.5, h: 1.5 }], [[0, L1]]);
    frameWall(cutL2, 4.5, [{ x: 1.4, y: 4.45, w: 1.2, h: 0.9 }], [[L1 + SLAB, EAVE - Y0]]);
    const frontR = placed(-0.5, Y0, 4);
    wall(frontR, 5.5, 0, Ymid - Y0, [{ x: 1.1, y: 0, w: 1.0, h: 2.2, door: true }, { x: 2.9, y: 0.95, w: 1.8, h: 1.5, mullion: true }]);
    wall(frontR, 5.5, Ymid - Y0, EAVE - Y0, [{ x: 1.3, y: 3.9, w: 2.4, h: 1.4, mullion: true }]);
    frameWall(frontR, 5.5, [{ x: 1.1, y: 0, w: 1.0, h: 2.2 }, { x: 2.9, y: 0.95, w: 1.8, h: 1.5 }, { x: 1.3, y: 3.9, w: 2.4, h: 1.4 }], [[0, L1], [L1 + SLAB, EAVE - Y0]]);
    // belly band between storeys
    box(M.trim, -5.03, Ymid - .06, 4.0, 5.03, Ymid + .06, 4.06, house);
    // Left side (x = -5): deck slider at the back, the "siding section" upstairs peels off board by board in chapter 2
    const left = placed(-5, Y0, -4, -Math.PI / 2);
    wall(left, 8, 0, Ymid - Y0, [{ x: 0.8, y: 0, w: 2.6, h: 2.2, slider: true }, { x: 5.0, y: 0.95, w: 1.4, h: 1.4 }]);
    wall(left, 1.0, Ymid - Y0, EAVE - Y0);
    frameWall(left, 8, [{ x: 0.8, y: 0, w: 2.6, h: 2.2 }, { x: 5.0, y: 0.95, w: 1.4, h: 1.4 }, { x: 5.1, y: 3.85, w: 1.2, h: 1.0 }], [[0, L1], [L1 + SLAB, EAVE - Y0]]);
    box(M.wrap, 1.0, Ymid - Y0, -0.16, 4.2, EAVE - Y0, -0.035, left);         // house wrap behind the section
    const boards = [];
    {
        const y0 = Ymid - Y0, y1 = EAVE - Y0, n = 16, h = (y1 - y0) / n;
        for (let i = 0; i < n; i++) {
            const b = piece(M.board, 1.0, 0, -0.035, 4.2, h + .025, 0.0, left);
            b.position.y = y0 + i * h; b.rotation.x = -0.05;                    // lap overlap: bottom edge kicks out
            b.userData.y = b.position.y;
            boards.push(b);
        }
        boards.reverse();                                                       // peel from the top down
    }
    wall(placed(4.2, 0, 0, 0, left), 3.8, Ymid - Y0, EAVE - Y0, [{ x: 0.9, y: 3.85, w: 1.2, h: 1.0 }]);
    // Right side (x = +5) and back (z = -4)
    const right = placed(5, Y0, 4, Math.PI / 2);
    wall(right, 8, 0, EAVE - Y0, [{ x: 1.6, y: 4.0, w: 1.4, h: 1.3 }]);
    frameWall(right, 8, [{ x: 1.6, y: 4.0, w: 1.4, h: 1.3 }], [[0, L1], [L1 + SLAB, EAVE - Y0]]);
    const back = placed(5, Y0, -4, Math.PI);
    wall(back, 10, 0, EAVE - Y0, [{ x: 1.5, y: 0.95, w: 1.6, h: 1.5 }, { x: 6.2, y: 4.0, w: 1.6, h: 1.3 }]);
    frameWall(back, 10, [{ x: 1.5, y: 0.95, w: 1.6, h: 1.5 }, { x: 6.2, y: 4.0, w: 1.6, h: 1.3 }], [[0, L1], [L1 + SLAB, EAVE - Y0]]);
    // Gable ends (triangles) on the left and right sides
    [[-5, -4, -Math.PI / 2], [5, 4, Math.PI / 2]].forEach(([x, z, ry]) => {
        const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(8, 0), new THREE.Vector2(4, RISE)]);
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false });
        g.translate(0, EAVE - Y0, -0.16); worldUV(g, 1.08);
        const m = new THREE.Mesh(g, M.siding); placed(x, Y0, z, ry).add(m);
    });
    // Corner boards
    [[-5.02, 4.02], [5.02, 4.02], [-5.02, -4.02], [5.02, -4.02]].forEach(([x, z]) => box(M.trim, x - .07, Y0, z - .07, x + .07, EAVE, z + .07, house));

    // Covered entry with a warm porch light
    const entry = new THREE.Group(); house.add(entry);
    box(M.concrete, 0.35, GROUND, 4.0, 1.95, Y0, 5.35, entry);
    [0.42, 1.88].forEach(x => box(M.cedar, x - .07, Y0, 5.1, x + .07, Y0 + 2.75, 5.24, entry));
    box(M.cedar, 0.2, Y0 + 2.75, 4.0, 2.1, Y0 + 2.85, 5.45, entry);
    box(M.roof, 0.12, Y0 + 2.85, 3.95, 2.18, Y0 + 2.97, 5.55, entry);
    const sconce = box(M.lamp, 0.22, Y0 + 1.95, 4.02, 0.34, Y0 + 2.2, 4.1, entry);
    const porch = new THREE.PointLight('#ffc27a', 0, 5, 1.8); porch.position.set(1.15, Y0 + 2.5, 4.7); entry.add(porch);

    // ── Interior (left half: kitchen below, bathroom above) ──
    const interior = new THREE.Group(); house.add(interior);
    box(M.osb, -4.84, Y0, -3.84, 4.84, Y0 + .02, 3.84, interior);                 // subfloor
    box(M.floor, -4.84, Y0 + .02, -3.84, 4.84, F1, 0.3, interior);                // finished floor, rest of storey
    box(M.floor, -0.6, Y0 + .02, 0.3, 4.84, F1, 3.84, interior);
    // kitchen floor that gets laid plank row by plank row
    const planks = [];
    for (let i = 0, n = 12; i < n; i++) {
        const z0 = 0.3 + (3.54 / n) * i, z1 = z0 + 3.54 / n - .004;
        planks.push(piece(M.floor, -4.84, Y0 + .02, z0, -0.6, F1, z1, interior, 'left'));
    }
    box(M.concrete, -4.86, Y0 + L1, -3.86, 4.86, Y0 + L1 + SLAB, 3.86, interior);  // floor system between storeys
    box(M.floor, -1.8, Y0 + L1 + SLAB, -3.84, 4.84, F2, 3.84, interior);
    box(M.floor, -4.84, Y0 + L1 + SLAB, -3.84, -1.8, F2, 0.3, interior);
    box(M.lining, -4.86, EAVE - .1, -3.86, 4.86, EAVE, 3.86, interior);            // ceiling / attic floor
    // Painted inside faces of the exterior walls (so no siding shows indoors through the cutaway)
    const lining = (g, w, ops) => [[0, L1], [L1 + SLAB, EAVE - Y0 - .1]].forEach(([a, b]) => wall(g, w, a, b, ops, M.lining, 0.02, -0.16));
    lining(frontR, 5.5, [{ x: 1.1, y: 0, w: 1.0, h: 2.2 }, { x: 2.9, y: 0.95, w: 1.8, h: 1.5 }, { x: 1.3, y: 3.9, w: 2.4, h: 1.4 }]);
    lining(left, 8, [{ x: 0.8, y: 0, w: 2.6, h: 2.2 }, { x: 5.0, y: 0.95, w: 1.4, h: 1.4 }, { x: 5.1, y: 3.85, w: 1.2, h: 1.0 }]);
    lining(right, 8, [{ x: 1.6, y: 4.0, w: 1.4, h: 1.3 }]);
    lining(back, 10, [{ x: 1.5, y: 0.95, w: 1.6, h: 1.5 }, { x: 6.2, y: 4.0, w: 1.6, h: 1.3 }]);
    box(M.paintWall, -4.84, Y0, 0.3, -0.6, Y0 + L1, 0.42, interior);
    // Kitchen + bath fixtures, each built in its own beat (order = install order)
    const fit = [];
    const add = (...a) => { const m = piece(...a); fit.push(m); return m; };
    add(M.cabinet, -4.7, F1, 0.42, -1.4, F1 + .86, 1.02, interior);               // base cabinets
    add(M.quartz, -4.72, F1 + .86, 0.42, -1.38, F1 + .9, 1.06, interior);          // counter
    add(M.tile, -4.7, F1 + .9, 0.42, -1.4, F1 + 1.45, 0.44, interior);             // backsplash
    add(M.cabinet, -4.7, F1 + 1.45, 0.42, -1.4, F1 + 2.2, 0.77, interior);         // uppers
    add(M.dark, -3.2, F1 + .1, 1.02, -2.6, F1 + .84, 1.04, interior);              // range front
    add(M.appliance, -1.3, F1, 0.44, -0.62, F1 + 1.95, 1.1, interior);             // refrigerator
    add(M.deck, -3.9, F1, 2.0, -1.9, F1 + .88, 2.9, interior);                     // island (cedar)
    add(M.quartz, -3.98, F1 + .88, 1.95, -1.82, F1 + .92, 2.95, interior);
    const pendants = [-3.4, -2.4].map(x => {
        const g = new THREE.Group(); interior.add(g);
        box(M.dark, x - .005, F1 + 2.05, 2.445, x + .005, Y0 + L1, 2.455, g);
        const l = new THREE.Mesh(new THREE.SphereGeometry(.11, 16, 12), M.lamp); l.position.set(x, F1 + 2.0, 2.45); g.add(l);
        return g;
    });
    // Bathroom: tile floor, cedar vanity, quartz top, mirror, tiled shower with glass
    box(M.paintWall, -4.84, F2, 0.3, -1.8, EAVE - .1, 0.42, interior);
    box(M.lining, -1.92, F2, 0.42, -1.8, EAVE - .1, 3.84, interior);
    box(M.tile, -4.84, F2 - .03, 0.42, -1.92, F2 + .01, 3.84, interior);
    add(M.vanity, -4.6, F2, 0.42, -3.3, F2 + .85, 0.97, interior);
    add(M.quartz, -4.62, F2 + .85, 0.42, -3.28, F2 + .89, 1.0, interior);
    add(M.mirror, -4.4, F2 + 1.1, 0.42, -3.5, F2 + 1.85, 0.44, interior);
    add(M.tile, -2.95, F2, 0.42, -1.92, F2 + 2.2, 0.45, interior);
    add(M.tile, -1.95, F2, 0.42, -1.92, F2 + 2.2, 1.6, interior);
    add(M.quartz, -2.95, F2, 0.42, -1.92, F2 + .06, 1.6, interior);
    add(M.glass, -2.6, F2 + .06, 1.58, -1.95, F2 + 2.0, 1.6, interior);
    fit.forEach(m => { m.userData.y = m.position.y; });
    const lightK = new THREE.PointLight('#ffc98a', 0, 7, 1.6); lightK.position.set(-2.8, F1 + 2.3, 2.2); interior.add(lightK);
    const lightB = new THREE.PointLight('#ffd3a0', 0, 5, 1.6); lightB.position.set(-3.3, F2 + 2.0, 2.1); interior.add(lightB);

    // ── Roof: rafters, sheathing, underlayment and standing-seam metal. The layers separate in chapter 2. ──
    const pitch = Math.atan2(RISE, 4), OH = 0.5, RAKE = 0.4;
    const slopeLen = (4 + OH) / Math.cos(pitch);
    const roofFixed = new THREE.Group(); house.add(roofFixed);
    const layers = { sheath: new THREE.Group(), felt: new THREE.Group(), metal: new THREE.Group() };
    Object.values(layers).forEach(g => house.add(g));
    // a slab lying on the roof plane, `off` metres above the rafter tops
    function roofSlab(group, mat, side, th, off, inset = 0) {
        const g = new THREE.BoxGeometry(10 + RAKE * 2 - inset * 2, th, slopeLen - inset);
        worldUV(g, UVS.get(mat) || 1);
        const m = new THREE.Mesh(g, mat);
        m.rotation.x = side * pitch;
        const nOff = off + th / 2;   // along the roof normal
        const zc = side * (4 + OH - inset) / 2, yc = EAVE + RISE - Math.tan(pitch) * (4 + OH - inset) / 2;
        m.position.set(0, yc + nOff * Math.cos(pitch), zc + side * nOff * Math.sin(pitch));
        group.add(m);
        return m;
    }
    [1, -1].forEach(side => {
        roofSlab(layers.sheath, M.osb, side, 0.03, 0);
        roofSlab(layers.felt, M.felt, side, 0.008, 0.03, 0.05);
        const metal = roofSlab(layers.metal, M.roof, side, 0.03, 0.04);
        // raised standing seams, every 0.45 m
        const n = Math.floor((10 + RAKE * 2) / 0.45);
        const seams = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.05, slopeLen), M.roof, n);
        for (let i = 0; i < n; i++) { dmy.position.set(-5 - RAKE + 0.225 + i * 0.45, 0.035, 0); dmy.quaternion.identity(); dmy.scale.set(1, 1, 1); dmy.updateMatrix(); seams.setMatrixAt(i, dmy.matrix); }
        metal.add(seams);
        // rafters (stay put; visible when the sheathing lifts)
        for (let x = -4.8; x <= 4.81; x += 0.6) {
            const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, slopeLen - OH / Math.cos(pitch)), M.stud);
            r.rotation.x = side * pitch;
            const zc = side * 2, yc = EAVE + RISE / 2 - 0.12 / Math.cos(pitch);
            r.position.set(x, yc, zc); roofFixed.add(r);
        }
        // fascia, soffit and a K-style gutter on the eave
        const zEdge = side * (4 + OH), yEdge = EAVE - Math.tan(pitch) * OH;
        box(M.trim, -5 - RAKE, yEdge - .2, zEdge - (side > 0 ? .06 : 0), 5 + RAKE, yEdge + .04, zEdge + (side > 0 ? 0 : .06), roofFixed);
        box(M.cedar, -5 - RAKE, yEdge - .2, side > 0 ? 4 : -4 - OH, 5 + RAKE, yEdge - .18, side > 0 ? 4 + OH : -4, roofFixed);
        const gz = zEdge + side * 0.09;
        box(M.gutter, -5 - RAKE, yEdge - .2, gz - .07, 5 + RAKE, yEdge - .06, gz + .07, roofFixed);
        // downspouts at both ends of each gutter
        [-5 - RAKE + .25, 5 + RAKE - .25].forEach(x => {
            box(M.gutter, x - .035, GROUND + .05, side * 4.07 - .035, x + .035, yEdge - .2, side * 4.07 + .035, house);
            box(M.gutter, x - .035, yEdge - .3, side * 4.07, x + .035, yEdge - .22, gz, house);
            box(M.concrete, x - .15, GROUND, side * 4.3 - .2, x + .15, GROUND + .03, side * 4.3 + .2, house); // splash block
        });
    });
    box(M.stud, -5, EAVE + RISE - .3, -.04, 5, EAVE + RISE, .04, roofFixed);                 // ridge beam
    box(M.trim, -5 - RAKE, EAVE + RISE + .02, -.13, 5 + RAKE, EAVE + RISE + .16, .13, layers.metal); // ridge cap
    // rake trim on both gable ends
    [-5 - RAKE, 5 + RAKE - .06].forEach(x => [1, -1].forEach(side => {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, slopeLen), M.trim);
        r.rotation.x = side * pitch;
        r.position.set(x + .03, EAVE + RISE - Math.tan(pitch) * (4 + OH) / 2 + .02, side * (4 + OH) / 2);
        layers.metal.add(r);
    }));

    // ── Addition (right side) with a wall section that shows its layers; steps out in chapter 4 ──
    const addition = new THREE.Group(); house.add(addition);
    const AH = 3.1;
    box(M.concrete, 5.0, GROUND, -3.1, 9.4, Y0, 1.9, addition);
    ao(AO_SQ, 7.2, GROUND + .007, -0.6, 5.6, 6.2, addition);
    const addFront = placed(5.0, Y0, 1.8, 0, addition);
    wall(addFront, 2.6, 0, AH, [{ x: 0.45, y: 0.9, w: 1.8, h: 1.5, mullion: true }], M.addSiding);
    frameWall(addFront, 2.6, [{ x: 0.45, y: 0.9, w: 1.8, h: 1.5 }], [[0, AH]]);
    const frameSec = placed(2.6, 0, 0, 0, addFront);
    const framingSiding = new THREE.Group(); frameSec.add(framingSiding);
    wall(framingSiding, 1.8, 0, AH, [], M.addSiding, 0.03);
    const framingOsb = new THREE.Group(); frameSec.add(framingOsb);
    box(M.osb, 0, 0, -0.045, 1.8, AH, -0.03, framingOsb);
    box(M.wrap, 0, 0, -0.03, 1.8, AH, -0.027, framingOsb);
    for (let x = 0.05; x < 1.8; x += 0.406) box(M.stud, x, 0.04, -0.17, x + .04, AH - .08, -0.045, frameSec);  // studs @ 16" o.c.
    box(M.stud, 0, 0, -0.17, 1.8, 0.04, -0.045, frameSec); box(M.stud, 0, AH - .08, -0.17, 1.8, AH, -0.045, frameSec);
    box(M.cavity, 0, 0, -0.19, 1.8, AH, -0.17, frameSec);
    const addSide = placed(9.4, Y0, 1.8, Math.PI / 2, addition), addBack = placed(9.4, Y0, -3.1, Math.PI, addition);
    wall(addSide, 4.9, 0, AH, [{ x: 1.6, y: 0.9, w: 1.6, h: 1.4 }], M.addSiding);
    wall(addBack, 4.4, 0, AH, [], M.addSiding);
    frameWall(addSide, 4.9, [{ x: 1.6, y: 0.9, w: 1.6, h: 1.4 }], [[0, AH]]);
    frameWall(addBack, 4.4, [], [[0, AH]]);
    [[9.42, 1.82], [9.42, -3.12]].forEach(([x, z]) => box(M.trim, x - .07, Y0, z - .07, x + .07, Y0 + AH, z + .07, addition));
    const aRoof = new THREE.Group(); addition.add(aRoof);
    const shed = new THREE.Mesh(worldUV(new THREE.BoxGeometry(4.9, .12, 5.6), 1), M.roof);
    shed.position.set(7.35, Y0 + AH + .2, -0.6); shed.rotation.z = -0.07; aRoof.add(shed);
    box(M.trim, 9.75, Y0 + AH - .08, -3.4, 9.85, Y0 + AH + .08, 2.2, aRoof);
    box(M.gutter, 9.85, Y0 + AH - .12, -3.4, 9.98, Y0 + AH + .01, 2.2, aRoof);
    box(M.gutter, 9.87, GROUND + .05, 1.9, 9.95, Y0 + AH - .12, 1.98, addition);
    box(M.cedar, 5.0, Y0 + AH - .02, 1.8, 9.8, Y0 + AH + .02, 2.2, aRoof);
    box(M.osb, 5.0, Y0, -3.0, 9.3, Y0 + .02, 1.7, addition);

    // ── Deck off the kitchen/dining side: joists stay, boards are laid one by one in chapter 4 ──
    const deck = new THREE.Group(); house.add(deck);
    const DTOP = Y0 - .02, DX0 = -9.2, DX1 = -5.0, DZ0 = -3.6, DZ1 = 0.6;
    box(M.cedar, DX0, GROUND, DZ0, DX0 + .1, DTOP - .16, DZ1, deck);                  // rim boards
    box(M.cedar, DX0, GROUND, DZ1 - .1, DX1, DTOP - .16, DZ1, deck);
    for (let x = DX0 + .3; x < DX1; x += 0.41) box(M.joist, x - .025, DTOP - .26, DZ0, x + .025, DTOP - .04, DZ1 - .1, deck);
    box(M.joist, DX0, DTOP - .34, -1.6, DX1, DTOP - .26, -1.45, deck);                // beam
    ao(AO_SQ, (DX0 + DX1) / 2, GROUND + .008, (DZ0 + DZ1) / 2, 5.2, 5.0, deck);
    const deckBoards = [];
    {
        const n = 28, w = (DZ1 - DZ0) / n;
        for (let i = 0; i < n; i++) {
            const z0 = DZ0 + i * w;
            deckBoards.push(piece(M.deck, DX0, DTOP - .04, z0 + .004, DX1, DTOP, z0 + w - .004, deck, 'right'));
        }
        deckBoards.reverse();                                                          // lay from the house outward
    }
    [[-9.15, -3.55], [-9.15, -1.5], [-9.15, 0.55], [-7.4, 0.55], [-5.6, 0.55]].forEach(([x, z]) => box(M.trim, x - .05, GROUND, z - .05, x + .05, Y0 + 1.0, z + .05, deck));
    box(M.deck, -9.22, Y0 + 1.0, -3.6, -9.08, Y0 + 1.06, 0.62, deck);
    box(M.deck, -9.22, Y0 + 1.0, 0.48, -6.9, Y0 + 1.06, 0.62, deck);
    // cable-style rail infill
    [0.2, 0.35, 0.5, 0.65, 0.8].forEach(h => { box(M.appliance, -9.165, Y0 + h, -3.55, -9.135, Y0 + h + .012, 0.55, deck); box(M.appliance, -9.15, Y0 + h, 0.535, -6.9, Y0 + h + .012, 0.565, deck); });
    box(M.deck, -6.8, GROUND, 0.6, -5.4, GROUND + .05, 1.15, deck);
    box(M.deck, -6.8, GROUND + .14, 0.6, -5.4, GROUND + .19, 0.88, deck);              // step

    // Shadows: everything casts and receives, except glass, lawn and the soft contact shadows
    root.traverse(o => {
        if (!o.isMesh) return;
        const ns = o.userData.noShadow;
        o.castShadow = !ns && o.material !== M.glass && o.material !== M.lawn && o.material !== M.mulch;
        o.receiveShadow = !ns;
    });

    // Cutaway panels fade independently: give them their own material copies.
    const frameClones = [];
    const fadeMats = [];
    [cutL1, cutL2, framingSiding, framingOsb].forEach(g => {
        const list = [];
        g.traverse(o => { if (o.isMesh) { const src = o.material; o.material = src.clone(); o.material.userData.src = src; if (src === M.frame) frameClones.push(o.material); if (src === M.glass) o.userData.glass = true; o.userData.baseOpacity = o.material.opacity; owned.push(o.material); list.push(o); } });
        fadeMats.push(list);
    });
    function fade(group, list, a) {
        group.visible = a > 0.01;
        list.forEach(o => {
            const t = a < 0.999;
            if (o.material.transparent !== (t || o.userData.baseOpacity < 1)) { o.material.transparent = t || o.userData.baseOpacity < 1; o.material.needsUpdate = true; }
            o.material.opacity = o.userData.baseOpacity * a;
            o.material.depthWrite = a > 0.98;
            o.castShadow = a > 0.5 && !o.userData.glass;
        });
    }

    // Build-up at the top of the page: two rising "install lines". Sheathing, wrap and underlayment go on first,
    // then siding, windows, doors, trim, roofing and interior finishes follow. Studs and rafters are never clipped.
    renderer.localClippingEnabled = true;
    const leadPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100), skinPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
    const LEAD = new Set([M.osb, M.felt, M.wrap]);
    const SKIN = new Set([M.deck, M.siding, M.addSiding, M.board, M.trim, M.gutter, M.frame, M.glass, M.roof, M.cedar, M.lining, M.paintWall, M.lamp, M.floor, M.tile, M.appliance]);
    root.traverse(o => {
        if (!o.isMesh) return;
        const base = o.material.userData.src || o.material;
        if (LEAD.has(base)) o.material.clippingPlanes = [leadPlane];
        else if (SKIN.has(base)) o.material.clippingPlanes = [skinPlane];
    });
    const TOP = EAVE + RISE + 0.5;

    // Label anchors (world positions, updated with the moving parts)
    const anchors = {
        roof: new THREE.Vector3(2.2, EAVE + RISE * 0.55, 1.9),
        siding: new THREE.Vector3(-5.6, Ymid + 1.2, -1.4),
        windows: new THREE.Vector3(3.4, Y0 + 2.3, 4.1),
        kitchen: new THREE.Vector3(-3.0, F1 + 1.2, 1.6),
        bath: new THREE.Vector3(-3.9, F2 + 1.4, 1.4),
        floor: new THREE.Vector3(-1.7, F1 + .05, 3.3),
        addition: new THREE.Vector3(7.2, Y0 + AH + .5, 0),
        deck: new THREE.Vector3(-7.2, Y0 + 1.2, -1.2),
        framing: new THREE.Vector3(8.5, Y0 + 1.6, 2.0),
        studs: new THREE.Vector3(1.2, Ymid + 0.9, 4.1),   // bare stud wall on the opening view
    };
    const anchorBase = Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, v.clone()]));

    const cFrame = new THREE.Color(COL.frame), cCopper = new THREE.Color(COL.copper), cGold = new THREE.Color(COL.gold);
    const cDry = new THREE.Color(COL.drywall), cPaint = new THREE.Color(COL.paint);
    let W = 1, H = 1, shift = 0, fitK = 1, ptrX = 0, ptrY = 0;
    const DIST = opts.dist || 1.7;
    const right3 = new THREE.Vector3(), camUp = new THREE.Vector3();
    let lastShadowKey = '';

    function setState(s) {
        // Camera: pulled back on narrow aspect ratios so the house never crops; a touch of pointer parallax on desktop
        const [px, py, pz] = s.camera.pos, [tx, ty, tz] = s.camera.target;
        const k = fitK * DIST * (1 + 0.03 * s.intro);
        camera.position.set(tx + (px - tx) * k, ty + (py - ty) * k, tz + (pz - tz) * k);
        camera.lookAt(tx, ty, tz);
        if (ptrX || ptrY) {
            camera.updateMatrixWorld();
            right3.setFromMatrixColumn(camera.matrixWorld, 0); camUp.setFromMatrixColumn(camera.matrixWorld, 1);
            camera.position.addScaledVector(right3, ptrX * 0.9).addScaledVector(camUp, -ptrY * 0.5);
            camera.lookAt(tx, ty, tz);
        }

        // Build-up: framing only at b = 0, sheathing climbs, then the finished skin climbs over it
        const bld = s.build ?? 1;
        const sh = ease((bld - 0.12) / 0.45), sk = clamp01((bld - 0.38) / 0.62);
        leadPlane.constant = bld >= 1 ? 100 : GROUND - 0.05 + (TOP - GROUND) * sh;
        skinPlane.constant = bld >= 1 ? 100 : GROUND + 0.1 + (TOP - GROUND) * sk;
        const inside = ease((bld - 0.8) / 0.2);

        // Exterior: roof layers separate (metal highest), siding boards peel top-down, frames warm to copper
        const r = s.roofLift;
        layers.metal.position.y = 1.5 * ease(r * 1.3);
        layers.felt.position.y = 0.85 * ease(r * 1.3 - 0.15);
        layers.sheath.position.y = 0.32 * ease(r * 1.3 - 0.3);
        boards.forEach((b, i) => {
            const t = stag(s.sidingOffset, i, boards.length, 0.7);
            const fan = 0.45 + 0.75 * (i / (boards.length - 1));   // lower boards travel furthest
            b.position.z = fan * t;
            b.position.y = b.userData.y - 0.1 * t + 0.03 * t * (boards.length - i);
            b.rotation.x = -0.05 - 0.3 * t;
        });
        M.frame.color.copy(cFrame).lerp(cCopper, 0.85 * s.frames);
        M.frame.emissive.copy(cCopper).multiplyScalar(0.22 * s.frames);
        frameClones.forEach(m => { m.color.copy(M.frame.color); m.emissive.copy(M.frame.emissive); });

        // Interior: the two wall panels slide out one after the other
        const c1 = ease(s.cutaway * 1.35), c2 = ease(s.cutaway * 1.35 - 0.35);
        cutL1.position.z = 4 + 1.2 * c1; cutL2.position.z = 4 + 1.2 * c2;
        fade(cutL1, fadeMats[0], 1 - c1); fade(cutL2, fadeMats[1], 1 - c2);
        // floor laid plank row by plank row, then fixtures go in one at a time
        planks.forEach((m, i) => { const t = stag(Math.min(s.floorFinish, inside), i, planks.length, 0.75); m.scale.x = Math.max(0.001, t); m.visible = t > 0.002; });
        fit.forEach((m, i) => {
            const t = stag(Math.min(s.furnish, inside), i, fit.length, 0.8);
            m.visible = t > 0.002;
            m.scale.set(0.9 + 0.1 * t, Math.max(0.001, t), 0.9 + 0.1 * t);
            m.position.y = m.userData.y + 0.25 * (1 - t);
        });
        pendants.forEach((g, i) => { const t = stag(Math.min(s.furnish, inside), 14 + i, 16, 0.8); g.visible = t > 0.01; g.position.y = 0.4 * (1 - t); });
        M.paintWall.color.copy(cDry).lerp(cPaint, s.paint);
        [M.cabinet, M.vanity].forEach(m => m.emissive.copy(cGold).multiplyScalar(0.2 * s.cabinets));
        M.deck.emissive.copy(cGold).multiplyScalar(0.12 * Math.max(s.cabinets, s.expandGlow));
        const lit = Math.max(s.cutaway * s.furnish, s.dusk);
        M.lamp.emissiveIntensity = 2.4 * lit;
        lightK.intensity = 9 * lit; lightB.intensity = 6 * lit;

        // Expand: addition slides out, its wall shows siding, sheathing and studs; deck boards get laid
        addition.position.x = 1.15 * s.addition;
        M.addSiding.emissive.copy(cGold).multiplyScalar(0.13 * s.expandGlow);
        const f1 = ease(s.framing * 1.5), f2 = ease(s.framing * 1.5 - 0.5);
        framingSiding.position.z = 0.55 * f1; fade(framingSiding, fadeMats[2], 1 - f1);
        framingOsb.position.z = 0.35 * f2; fade(framingOsb, fadeMats[3], 1 - f2);
        deckBoards.forEach((b, i) => {
            const t = stag(Math.min(s.deckBuild, ease((bld - 0.55) / 0.4)), i, deckBoards.length, 0.85);
            b.visible = t > 0.002; b.scale.x = Math.max(0.001, t); b.position.y = DTOP - .04 + 0.2 * (1 - t);
        });

        // Dusk (final chapter): sun drops and warms, sky cools, windows and porch glow
        const d = s.dusk;
        sun.position.lerpVectors(SUN_DAY, SUN_DUSK, d);
        sun.color.copy(cSunDay).lerp(cSunDusk, d);
        sun.intensity = 3.2 - 1.7 * d;
        hemi.color.copy(cSkyDay).lerp(cSkyDusk, d);
        hemi.intensity = 0.8 - 0.42 * d;
        scene.environmentIntensity = 0.5 - 0.25 * d;
        renderer.toneMappingExposure = 1.05 + 0.12 * d;
        M.glass.emissiveIntensity = 0.9 * d;
        fadeMats.forEach(list => list.forEach(o => { if (o.userData.glass) o.material.emissiveIntensity = 0.9 * d; }));
        porch.intensity = 4 * d;

        // Moving anchors
        anchors.roof.copy(anchorBase.roof).y += 1.5 * ease(r * 1.3);
        anchors.siding.copy(anchorBase.siding).x -= 0.5 * s.sidingOffset;
        anchors.addition.copy(anchorBase.addition).x += 1.15 * s.addition;
        anchors.framing.copy(anchorBase.framing).x += 1.15 * s.addition;

        // Only re-render the shadow map when something that casts shadows has moved
        const key = [bld, r, s.sidingOffset, s.cutaway, s.floorFinish, s.furnish, s.addition, s.framing, s.deckBuild, d].map(v => v.toFixed(3)).join();
        if (key !== lastShadowKey) { lastShadowKey = key; shadowDirty = true; }
    }

    function resize(w, h, opts2 = {}) {
        W = w; H = h; shift = opts2.shift || 0;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // keep the house inside the visible area to the right of the copy
        fitK = Math.max(1, (opts2.fitAspect || 1.6) / camera.aspect);
        if (shift) camera.setViewOffset(w, h, -shift * w, 0, w, h); else camera.clearViewOffset();
        camera.updateProjectionMatrix();
    }

    // Adaptive resolution: the controller lowers this on slower machines
    function setQuality(scale) {
        const next = Math.max(0.75, Math.min(maxDpr, maxDpr * scale));
        if (Math.abs(next - dpr) < 0.01) return false;
        dpr = next; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
        return true;
    }
    function setPointer(x, y) { ptrX = x; ptrY = y; }

    const v = new THREE.Vector3();
    function project(name) {
        v.copy(anchors[name]).project(camera);
        return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, visible: v.z < 1 };
    }

    function render() {
        if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
        renderer.render(scene, camera);
    }

    function dispose() {
        root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
        owned.forEach(x => x.dispose && x.dispose());
        envTex.dispose(); pmrem.dispose();
        renderer.dispose();
        renderer.forceContextLoss && renderer.forceContextLoss();
    }

    return { setState, resize, render, project, dispose, renderer, setQuality, setPointer };
}
