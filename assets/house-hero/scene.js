// "House of Possibilities" — the 3D house.
// Builds one consistent procedural Pacific Northwest home (real geometry, no downloaded model)
// and applies a state object from story.js. Rendering is on demand: the controller calls render().
import * as THREE from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

const COL = {
    siding: '#bdb8ad', wrap: '#d9d8d2', trim: '#23211f', frame: '#1c1b1a', copper: '#be7258', gold: '#c9a96e',
    roof: '#34373a', cedar: '#8e6244', concrete: '#c9c3b8', plinth: '#2a2723', lawn: '#3e4a34', osb: '#b99a68',
    drywall: '#d6d3cc', paint: '#d9cbb2', cabinet: '#e3ddd1', quartz: '#efebe4', floor: '#c49a6c', tile: '#e8e6e1',
};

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
        g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * alpha})`;
        g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2);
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
    seam: () => canvasTex(256, (g, s) => {          // standing-seam metal roof
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
        for (let x = 0; x < s; x += s / 2) { g.fillStyle = '#c9c9c9'; g.fillRect(x, 0, 6, s); g.fillStyle = '#ffffff'; g.fillRect(x + 6, 0, 3, s); }
        noise(g, s, 800, .04);
    }),
    cedar: () => canvasTex(512, (g, s) => {         // cedar boards, warm and varied
        const n = 6, h = s / n;
        for (let i = 0; i < n; i++) {
            const l = 0.86 + Math.random() * .2;
            g.fillStyle = `rgb(${255 * l | 0},${238 * l | 0},${222 * l | 0})`; g.fillRect(0, i * h, s, h);
            for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(120,70,40,${Math.random() * .12})`; g.fillRect(0, i * h + Math.random() * h, s, 1); }
            g.fillStyle = 'rgba(60,35,20,.45)'; g.fillRect(0, i * h, s, 2);
        }
    }),
    planks: () => canvasTex(512, (g, s) => {        // oak floor planks
        const n = 8, h = s / n;
        for (let i = 0; i < n; i++) {
            const l = 0.85 + Math.random() * .2;
            g.fillStyle = `rgb(${255 * l | 0},${240 * l | 0},${225 * l | 0})`; g.fillRect(0, i * h, s, h);
            for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(110,70,40,${Math.random() * .1})`; g.fillRect(0, i * h + Math.random() * h, s, 1); }
            g.fillStyle = 'rgba(70,45,25,.5)'; g.fillRect(0, i * h, s, 2);
            const j = Math.random() * s; g.fillRect(j, i * h, 2, h);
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
    grain: (base, amt) => canvasTex(256, (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); noise(g, s, 5000, amt); }),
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

export function createScene(canvas, opts = {}) {
    const low = !!opts.lowPower;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.capture });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.5;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);

    // ── Lights: warm late-day sun, soft sky fill ──
    scene.add(new THREE.HemisphereLight('#f3efe6', '#34322b', 0.8));
    const sun = new THREE.DirectionalLight('#ffdcb0', 3.2);
    sun.position.set(9, 17, 12.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 60 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
    scene.add(sun);

    // ── Materials ──
    const owned = [];
    const tex = t => (owned.push(t), t);
    const std = (o) => { const m = new THREE.MeshStandardMaterial(o); owned.push(m); return m; };
    const M = {
        siding: std({ color: COL.siding, map: tex(TEX.lap()), roughness: .86 }),
        wrap: std({ color: COL.wrap, roughness: .9 }),
        trim: std({ color: COL.trim, roughness: .6 }),
        frame: std({ color: COL.frame, roughness: .45, metalness: .2 }),
        glass: std({ color: '#2a3a42', roughness: .05, metalness: .85, transparent: true, opacity: .62 }),
        roof: std({ color: COL.roof, map: tex(TEX.seam()), roughness: .5, metalness: .45 }),
        cedar: std({ color: COL.cedar, map: tex(TEX.cedar()), roughness: .75 }),
        concrete: std({ color: COL.concrete, map: tex(TEX.grain('#ffffff', .07)), roughness: .95 }),
        plinth: std({ color: COL.plinth, roughness: .9 }),
        lawn: std({ color: COL.lawn, map: tex(TEX.grain('#ffffff', .06)), roughness: 1 }),
        osb: std({ color: COL.osb, map: tex(TEX.grain('#ffffff', .25)), roughness: .95 }),
        stud: std({ color: '#d2b48a', roughness: .85 }),
        paintWall: std({ color: COL.paint, roughness: .9 }),
        lining: std({ color: '#e7e2d8', roughness: .92 }),
        cabinet: std({ color: COL.cabinet, map: tex(TEX.cabinet()), roughness: .6 }),
        quartz: std({ color: COL.quartz, roughness: .28 }),
        floor: std({ color: COL.floor, map: tex(TEX.planks()), roughness: .55 }),
        tile: std({ color: COL.tile, map: tex(TEX.tile()), roughness: .35 }),
        dark: std({ color: '#1e1e1e', roughness: .5, metalness: .3 }),
        appliance: std({ color: '#9a9b9a', roughness: .35, metalness: .7 }),
        leaf: std({ color: '#1d3024', roughness: .95 }),
        leaf2: std({ color: '#243a29', roughness: .95 }),
        bark: std({ color: '#4a3526', roughness: 1 }),
        lamp: std({ color: '#ffd9a0', emissive: '#ffb866', emissiveIntensity: 0 }),
        mirror: std({ color: '#9fb0b8', roughness: .04, metalness: 1 }),
        cavity: std({ color: '#5f574c', roughness: 1 }),
    };
    M.addSiding = M.siding.clone(); owned.push(M.addSiding);
    M.deck = M.cedar.clone(); owned.push(M.deck);
    M.vanity = M.cedar.clone(); owned.push(M.vanity);

    const UVS = new Map([[M.siding, 1.08], [M.addSiding, 1.08], [M.roof, 1], [M.cedar, .9], [M.deck, .9], [M.vanity, .9],
        [M.concrete, 3], [M.lawn, 4], [M.osb, 1.2], [M.floor, 1.6], [M.tile, .8], [M.cabinet, .9]]);

    // box from min corner to max corner, already in place (so world-space UVs line up)
    function box(mat, x0, y0, z0, x1, y1, z1, parent) {
        const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
        g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        if (UVS.has(mat)) worldUV(g, UVS.get(mat));
        const m = new THREE.Mesh(g, mat);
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
        if (mat === M.lining) return;
        openings.forEach(o => {
            const f = 0.07, d = 0.12, z0 = -0.09, z1 = z0 + d;
            box(M.frame, o.x - f, o.y - f, z0, o.x + o.w + f, o.y, z1, parent);
            box(M.frame, o.x - f, o.y + o.h, z0, o.x + o.w + f, o.y + o.h + f, z1, parent);
            box(M.frame, o.x - f, o.y, z0, o.x, o.y + o.h, z1, parent);
            box(M.frame, o.x + o.w, o.y, z0, o.x + o.w + f, o.y + o.h, z1, parent);
            if (o.door) {
                box(M.cedar, o.x, o.y, -0.1, o.x + o.w, o.y + o.h, -0.05, parent);
                box(M.glass, o.x + o.w * .62, o.y + .25, -0.049, o.x + o.w * .86, o.y + o.h - .3, -0.045, parent).castShadow = false;
            } else {
                const gl = box(M.glass, o.x, o.y, -0.07, o.x + o.w, o.y + o.h, -0.06, parent); gl.castShadow = false;
                if (o.mullion) box(M.frame, o.x + o.w / 2 - .025, o.y, -0.08, o.x + o.w / 2 + .025, o.y + o.h, -0.04, parent);
                if (o.slider) box(M.frame, o.x + o.w / 2 - .03, o.y, -0.08, o.x + o.w / 2 + .03, o.y + o.h, -0.04, parent);
                box(M.trim, o.x - f, o.y - f - .03, -0.02, o.x + o.w + f, o.y - f, 0.05, parent); // sill
            }
        });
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

    // ── Site plinth, lawn, path, planting ──
    box(M.plinth, -13, 0, -9, 13.5, 0.38, 9.4);
    box(M.lawn, -12.8, 0.38, -8.8, 13.3, 0.42, 9.2);
    box(M.concrete, -5.1, 0.42, -4.1, 5.1, Y0, 4.1);                  // foundation stem
    for (let i = 0; i < 5; i++) box(M.concrete, 0.45, 0.42, 5.6 + i * 0.75, 1.75, 0.45, 6.1 + i * 0.75); // stepping pavers
    function conifer(x, z, h) {
        const g = placed(x, 0.42, z, 0, root);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, h * .25, 8), M.bark); trunk.position.y = h * .12; g.add(trunk);
        // Douglas-fir-like silhouette: several irregular, slightly rotated tiers
        const tiers = 6;
        for (let i = 0; i < tiers; i++) {
            const t = i / (tiers - 1), r = h * (0.24 - 0.17 * t), hh = h * (0.3 - 0.08 * t);
            const geo = new THREE.ConeGeometry(r, hh, 14, 1, false);
            const pos = geo.attributes.position;
            for (let k = 0; k < pos.count; k++) if (pos.getY(k) < hh / 2 - 1e-3) { const j = 0.82 + Math.random() * .3; pos.setX(k, pos.getX(k) * j); pos.setZ(k, pos.getZ(k) * j); }
            geo.computeVertexNormals();
            const c = new THREE.Mesh(geo, i % 2 ? M.leaf2 : M.leaf);
            c.position.y = h * (0.22 + 0.66 * t); c.rotation.y = i * 1.3; g.add(c);
        }
    }
    conifer(-11, -6.6, 7.2); conifer(11.6, -6.9, 6.2);
    const shrubGeo = new THREE.DodecahedronGeometry(0.42, 1);
    [[-4.3, 4.75], [-3.3, 4.85], [-2.1, 4.7], [2.7, 4.75], [3.7, 4.85], [4.5, 4.7], [6.2, 2.6], [8.9, 2.7]].forEach(([x, z], i) => {
        const s = new THREE.Mesh(shrubGeo, i % 3 ? M.leaf2 : M.leaf);
        s.position.set(x, 0.66, z); s.scale.set(1 + (i % 2) * .2, .72, 1); root.add(s);
    });
    // Fence (secondary): back-left corner of the lot
    for (let x = -12.5; x <= -4.9; x += 1.9) box(M.trim, x - .05, .42, -8.5, x + .05, 2.0, -8.4);
    box(M.cedar, -12.5, .55, -8.47, -4.9, 1.95, -8.42);

    // ── Main house walls ──
    // Front (z = +4). Left half is the cutaway; right half has the covered entry.
    const cutL1 = placed(-5, Y0, 4), cutL2 = placed(-5, Y0, 4);
    wall(cutL1, 4.5, 0, Ymid - Y0, [{ x: 1.0, y: 0.95, w: 2.5, h: 1.5, mullion: true }]);
    wall(cutL2, 4.5, Ymid - Y0, EAVE - Y0, [{ x: 1.4, y: 4.45, w: 1.2, h: 0.9 }]);
    const frontR = placed(-0.5, Y0, 4);
    wall(frontR, 5.5, 0, Ymid - Y0, [{ x: 1.1, y: 0, w: 1.0, h: 2.2, door: true }, { x: 2.9, y: 0.95, w: 1.8, h: 1.5, mullion: true }]);
    wall(frontR, 5.5, Ymid - Y0, EAVE - Y0, [{ x: 1.3, y: 3.9, w: 2.4, h: 1.4, mullion: true }]);
    // Left side (x = -5): deck slider at the back, the "siding section" upstairs that steps out in chapter 2
    const left = placed(-5, Y0, -4, -Math.PI / 2);
    wall(left, 8, 0, Ymid - Y0, [{ x: 0.8, y: 0, w: 2.6, h: 2.2, slider: true }, { x: 5.0, y: 0.95, w: 1.4, h: 1.4 }]);
    wall(left, 1.0, Ymid - Y0, EAVE - Y0);
    const sidingSec = placed(1.0, 0, 0, 0, left);
    box(M.wrap, 1.0, Ymid - Y0, -0.16, 4.2, EAVE - Y0, -0.04, left);          // house wrap behind the section
    wall(sidingSec, 3.2, Ymid - Y0, EAVE - Y0, [], M.siding, 0.04);
    wall(placed(4.2, 0, 0, 0, left), 3.8, Ymid - Y0, EAVE - Y0, [{ x: 0.9, y: 3.85, w: 1.2, h: 1.0 }]);
    // Right side (x = +5) and back (z = -4)
    const right = placed(5, Y0, 4, Math.PI / 2);
    wall(right, 8, 0, EAVE - Y0, [{ x: 1.6, y: 4.0, w: 1.4, h: 1.3 }]);
    const back = placed(5, Y0, -4, Math.PI);
    wall(back, 10, 0, EAVE - Y0, [{ x: 1.5, y: 0.95, w: 1.6, h: 1.5 }, { x: 6.2, y: 4.0, w: 1.6, h: 1.3 }]);
    // Gable ends (triangles) on the left and right sides
    [[-5, -4, -Math.PI / 2], [5, 4, Math.PI / 2]].forEach(([x, z, ry]) => {
        const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(8, 0), new THREE.Vector2(4, RISE)]);
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false });
        g.translate(0, EAVE - Y0, -0.16); worldUV(g, 1.08);
        const m = new THREE.Mesh(g, M.siding); placed(x, Y0, z, ry).add(m);
    });
    // Corner boards
    [[-5.02, 4.02], [5.02, 4.02], [-5.02, -4.02], [5.02, -4.02]].forEach(([x, z]) => box(M.trim, x - .07, Y0, z - .07, x + .07, EAVE, z + .07, house));

    // Covered entry
    const entry = new THREE.Group(); house.add(entry);
    box(M.concrete, 0.35, 0.42, 4.0, 1.95, Y0, 5.35, entry);
    [0.42, 1.88].forEach(x => box(M.cedar, x - .07, Y0, 5.1, x + .07, Y0 + 2.75, 5.24, entry));
    box(M.cedar, 0.2, Y0 + 2.75, 4.0, 2.1, Y0 + 2.85, 5.45, entry);
    box(M.roof, 0.12, Y0 + 2.85, 3.95, 2.18, Y0 + 2.97, 5.55, entry);

    // ── Interior (left half: kitchen below, bathroom above) ──
    const interior = new THREE.Group(); house.add(interior);
    box(M.osb, -4.84, Y0, -3.84, 4.84, Y0 + .02, 3.84, interior);                 // subfloor
    box(M.floor, -4.84, Y0 + .02, -3.84, 4.84, F1, 0.3, interior);                // finished floor, rest of storey
    box(M.floor, -0.6, Y0 + .02, 0.3, 4.84, F1, 3.84, interior);
    const floorSec = box(M.floor, 0, Y0 + .02, 0.3, 4.24, F1, 3.84, interior);     // kitchen floor section that re-lays
    floorSec.position.x = -4.84;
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
    const kitchenWall = box(M.paintWall, -4.84, Y0, 0.3, -0.6, Y0 + L1, 0.42, interior);
    // Kitchen: shaker cabinets, quartz tops, tile backsplash, wood island, pendants
    const cab = [];
    cab.push(box(M.cabinet, -4.7, F1, 0.42, -1.4, F1 + .86, 1.02, interior));
    box(M.quartz, -4.72, F1 + .86, 0.42, -1.38, F1 + .9, 1.06, interior);
    box(M.tile, -4.7, F1 + .9, 0.42, -1.4, F1 + 1.45, 0.44, interior);
    cab.push(box(M.cabinet, -4.7, F1 + 1.45, 0.42, -1.4, F1 + 2.2, 0.77, interior));
    box(M.dark, -3.2, F1 + .1, 1.02, -2.6, F1 + .84, 1.04, interior);             // range front
    box(M.appliance, -1.3, F1, 0.44, -0.62, F1 + 1.95, 1.1, interior);            // refrigerator
    cab.push(box(M.deck, -3.9, F1, 2.0, -1.9, F1 + .88, 2.9, interior));          // island (cedar)
    box(M.quartz, -3.98, F1 + .88, 1.95, -1.82, F1 + .92, 2.95, interior);
    [-3.4, -2.4].forEach(x => {
        box(M.dark, x - .005, F1 + 2.05, 2.445, x + .005, Y0 + L1, 2.455, interior);
        const l = new THREE.Mesh(new THREE.SphereGeometry(.11, 16, 12), M.lamp); l.position.set(x, F1 + 2.0, 2.45); interior.add(l);
    });
    // Bathroom: tile floor, cedar vanity, quartz top, mirror, tiled shower with glass
    box(M.paintWall, -4.84, F2, 0.3, -1.8, EAVE - .1, 0.42, interior);
    box(M.lining, -1.92, F2, 0.42, -1.8, EAVE - .1, 3.84, interior);
    box(M.tile, -4.84, F2 - .03, 0.42, -1.92, F2 + .01, 3.84, interior);
    cab.push(box(M.vanity, -4.6, F2, 0.42, -3.3, F2 + .85, 0.97, interior));
    box(M.quartz, -4.62, F2 + .85, 0.42, -3.28, F2 + .89, 1.0, interior);
    box(M.mirror, -4.4, F2 + 1.1, 0.42, -3.5, F2 + 1.85, 0.44, interior);
    box(M.tile, -2.95, F2, 0.42, -1.92, F2 + 2.2, 0.45, interior);
    box(M.tile, -1.95, F2, 0.42, -1.92, F2 + 2.2, 1.6, interior);
    box(M.quartz, -2.95, F2, 0.42, -1.92, F2 + .06, 1.6, interior);
    box(M.glass, -2.6, F2 + .06, 1.58, -1.95, F2 + 2.0, 1.6, interior).castShadow = false;
    const lightK = new THREE.PointLight('#ffc98a', 0, 7, 1.6); lightK.position.set(-2.8, F1 + 2.3, 2.2); interior.add(lightK);
    const lightB = new THREE.PointLight('#ffd3a0', 0, 5, 1.6); lightB.position.set(-3.3, F2 + 2.0, 2.1); interior.add(lightB);

    // ── Roof: standing seam, cedar soffits, dark fascia. Lifts as one assembly in chapter 2. ──
    const roof = new THREE.Group(); house.add(roof);
    const pitch = Math.atan2(RISE, 4), OH = 0.5, RAKE = 0.4, TH = 0.2;
    const slopeLen = (4 + OH) / Math.cos(pitch);
    [1, -1].forEach(side => {
        const g = new THREE.BoxGeometry(10 + RAKE * 2, TH, slopeLen);
        worldUV(g, 1);
        const slab = new THREE.Mesh(g, M.roof);
        slab.rotation.x = side * pitch;
        const zc = side * (4 + OH) / 2, yc = EAVE + RISE - Math.tan(pitch) * (4 + OH) / 2 + TH / 2 / Math.cos(pitch);
        slab.position.set(0, yc, zc);
        roof.add(slab);
        const zEdge = side * (4 + OH), yEdge = EAVE - Math.tan(pitch) * OH;
        box(M.trim, -5 - RAKE, yEdge - .12, zEdge - (side > 0 ? .06 : 0), 5 + RAKE, yEdge + .1, zEdge + (side > 0 ? 0 : .06), roof); // fascia
        box(M.cedar, -5 - RAKE, yEdge - .02, side > 0 ? 4 : -4 - OH, 5 + RAKE, yEdge, side > 0 ? 4 + OH : -4, roof);                 // soffit
    });
    box(M.trim, -5 - RAKE, EAVE + RISE + .12, -.1, 5 + RAKE, EAVE + RISE + .26, .1, roof); // ridge cap

    // ── Addition (right side) with framing section; steps out in chapter 4 ──
    const addition = new THREE.Group(); house.add(addition);
    const AH = 3.1;
    box(M.concrete, 5.0, 0.42, -3.1, 9.4, Y0, 1.9, addition);
    const addFront = placed(5.0, Y0, 1.8, 0, addition);
    wall(addFront, 2.6, 0, AH, [{ x: 0.45, y: 0.9, w: 1.8, h: 1.5, mullion: true }], M.addSiding);
    const frameSec = placed(2.6, 0, 0, 0, addFront);
    const framingSiding = new THREE.Group(); frameSec.add(framingSiding);
    wall(framingSiding, 1.8, 0, AH, [], M.addSiding);
    for (let x = 0.05; x < 1.8; x += 0.406) box(M.stud, x, 0.04, -0.15, x + .04, AH - .08, -0.02, frameSec);  // studs @ 16" o.c.
    box(M.stud, 0, 0, -0.15, 1.8, 0.04, -0.02, frameSec); box(M.stud, 0, AH - .08, -0.15, 1.8, AH, -0.02, frameSec);
    box(M.cavity, 0, 0, -0.17, 1.8, AH, -0.15, frameSec);
    wall(placed(9.4, Y0, 1.8, Math.PI / 2, addition), 4.9, 0, AH, [{ x: 1.6, y: 0.9, w: 1.6, h: 1.4 }], M.addSiding);
    wall(placed(9.4, Y0, -3.1, Math.PI, addition), 4.4, 0, AH, [], M.addSiding);
    [[9.42, 1.82], [9.42, -3.12]].forEach(([x, z]) => box(M.trim, x - .07, Y0, z - .07, x + .07, Y0 + AH, z + .07, addition));
    const aRoof = new THREE.Group(); addition.add(aRoof);
    const shed = new THREE.Mesh(worldUV(new THREE.BoxGeometry(4.9, .18, 5.6), 1), M.roof);
    shed.position.set(7.35, Y0 + AH + .2, -0.6); shed.rotation.z = -0.07; aRoof.add(shed);
    box(M.cedar, 5.0, Y0 + AH - .02, 1.8, 9.8, Y0 + AH + .02, 2.2, aRoof);
    box(M.osb, 5.0, Y0, -3.0, 9.3, Y0 + .02, 1.7, addition);

    // ── Deck off the kitchen/dining side ──
    const deck = new THREE.Group(); house.add(deck);
    box(M.deck, -9.2, Y0 - .1, -3.6, -5.0, Y0 - .02, 0.6, deck);
    box(M.cedar, -9.2, 0.42, -3.6, -9.1, Y0 - .1, 0.6, deck);
    box(M.cedar, -9.2, 0.42, 0.5, -5.0, Y0 - .1, 0.6, deck);
    [[-9.15, -3.55], [-9.15, -1.5], [-9.15, 0.55], [-7.4, 0.55], [-5.6, 0.55]].forEach(([x, z]) => box(M.trim, x - .05, Y0 - .02, z - .05, x + .05, Y0 + 1.0, z + .05, deck));
    box(M.deck, -9.22, Y0 + 1.0, -3.6, -9.08, Y0 + 1.06, 0.62, deck);
    box(M.deck, -9.22, Y0 + 1.0, 0.48, -6.9, Y0 + 1.06, 0.62, deck);
    [0.35, 0.65].forEach(h => { box(M.trim, -9.17, Y0 + h, -3.55, -9.13, Y0 + h + .02, 0.55, deck); box(M.trim, -9.15, Y0 + h, 0.53, -6.9, Y0 + h + .02, 0.57, deck); });
    box(M.deck, -6.8, 0.42, 0.6, -5.4, 0.47, 1.15, deck);

    // Shadows everywhere except glass
    root.traverse(o => { if (o.isMesh) { o.castShadow = o.material !== M.glass && o.material !== M.lawn; o.receiveShadow = true; } });

    // Cutaway panels fade independently: give them their own material copies.
    const frameClones = [];
    const fadeMats = [];
    [cutL1, cutL2, framingSiding].forEach(g => {
        const list = [];
        g.traverse(o => { if (o.isMesh) { const src = o.material; o.material = src.clone(); if (src === M.frame) frameClones.push(o.material); o.userData.baseOpacity = o.material.opacity; owned.push(o.material); list.push(o); } });
        fadeMats.push(list);
    });
    function fade(group, list, a) {
        group.visible = a > 0.01;
        list.forEach(o => {
            const t = a < 0.999;
            if (o.material.transparent !== (t || o.userData.baseOpacity < 1)) { o.material.transparent = t || o.userData.baseOpacity < 1; o.material.needsUpdate = true; }
            o.material.opacity = o.userData.baseOpacity * a;
            o.material.depthWrite = a > 0.98;
            o.castShadow = a > 0.5 && o.material !== M.glass;
        });
    }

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
    };
    const anchorBase = Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, v.clone()]));

    const cFrame = new THREE.Color(COL.frame), cCopper = new THREE.Color(COL.copper), cGold = new THREE.Color(COL.gold);
    const cDry = new THREE.Color(COL.drywall), cPaint = new THREE.Color(COL.paint);
    let W = 1, H = 1, shift = 0, fit = 1;
    const DIST = opts.dist || 1.7;

    function setState(s) {
        // Camera — pulled back on narrow aspect ratios so the house never crops
        const [px, py, pz] = s.camera.pos, [tx, ty, tz] = s.camera.target;
        const k = fit * DIST * (1 + 0.03 * s.intro);
        camera.position.set(tx + (px - tx) * k, ty + (py - ty) * k, tz + (pz - tz) * k);
        camera.lookAt(tx, ty, tz);
        // Exterior
        roof.position.y = 1.15 * s.roofLift;
        sidingSec.position.z = 0.4 * s.sidingOffset;
        M.frame.color.copy(cFrame).lerp(cCopper, 0.85 * s.frames);
        M.frame.emissive.copy(cCopper).multiplyScalar(0.22 * s.frames);
        frameClones.forEach(m => { m.color.copy(M.frame.color); m.emissive.copy(M.frame.emissive); });
        // Interior
        cutL1.position.z = 4 + 1.1 * s.cutaway; cutL2.position.z = 4 + 1.1 * s.cutaway;
        fade(cutL1, fadeMats[0], 1 - s.cutaway); fade(cutL2, fadeMats[1], 1 - s.cutaway);
        floorSec.scale.x = Math.max(0.001, s.floorFinish);
        M.paintWall.color.copy(cDry).lerp(cPaint, s.paint);
        [M.cabinet, M.vanity].forEach(m => m.emissive.copy(cGold).multiplyScalar(0.2 * s.cabinets));
        M.deck.emissive.copy(cGold).multiplyScalar(0.12 * Math.max(s.cabinets, s.expandGlow));
        M.lamp.emissiveIntensity = 2.2 * s.cutaway;
        lightK.intensity = 9 * s.cutaway; lightB.intensity = 6 * s.cutaway;
        // Expand
        addition.position.x = 1.15 * s.addition;
        M.addSiding.emissive.copy(cGold).multiplyScalar(0.13 * s.expandGlow);
        framingSiding.position.z = 0.5 * s.framing;
        fade(framingSiding, fadeMats[2], 1 - s.framing);
        // Moving anchors
        anchors.roof.copy(anchorBase.roof).y += 1.15 * s.roofLift;
        anchors.siding.copy(anchorBase.siding).x -= 0.4 * s.sidingOffset;
        anchors.addition.copy(anchorBase.addition).x += 1.15 * s.addition;
        anchors.framing.copy(anchorBase.framing).x += 1.15 * s.addition;
    }

    function resize(w, h, opts2 = {}) {
        W = w; H = h; shift = opts2.shift || 0;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // keep the house inside the visible area to the right of the copy
        fit = Math.max(1, (opts2.fitAspect || 1.6) / camera.aspect);
        if (shift) camera.setViewOffset(w, h, -shift * w, 0, w, h); else camera.clearViewOffset();
        camera.updateProjectionMatrix();
    }

    const v = new THREE.Vector3();
    function project(name) {
        v.copy(anchors[name]).project(camera);
        return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, visible: v.z < 1 };
    }

    function render() { renderer.render(scene, camera); }

    function dispose() {
        root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
        owned.forEach(x => x.dispose && x.dispose());
        envTex.dispose(); pmrem.dispose();
        renderer.dispose();
        renderer.forceContextLoss && renderer.forceContextLoss();
    }

    return { setState, resize, render, project, dispose, renderer };
}
