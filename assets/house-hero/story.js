// "House of Possibilities" — scroll timeline.
// Pure functions: scroll progress (0–1) in, scene state out. No DOM, no Three.js.
// Edit chapter ranges, camera stops and component timing here.

export const CHAPTERS = [
    { id: 'overview', label: 'Overview',     start: 0.00, end: 0.15, focus: 0.135 },
    { id: 'exterior', label: 'Exterior',     start: 0.15, end: 0.35, focus: 0.26 },
    { id: 'interior', label: 'Interior',     start: 0.35, end: 0.60, focus: 0.49 },
    { id: 'expand',   label: 'Expand',       start: 0.60, end: 0.80, focus: 0.71 },
    { id: 'project',  label: 'Your Project', start: 0.80, end: 1.00, focus: 0.97 },
];

// Camera stops: [progress, position, look-at target]. Between stops the camera eases;
// pairs of identical stops are "holds" so each composition stays still long enough to read.
const A = [[-14.5, 6.8, 17.5], [0.6, 2.7, 0]];      // front three-quarter, left
const A2 = [[-14.0, 6.6, 16.9], [0.6, 2.7, 0]];     // tiny settle
const B = [[-11.5, 9.2, 16.0], [0.2, 3.6, 0]];      // a little higher: roof, siding, windows
const C = [[-7.8, 6.6, 13.2], [-1.4, 3.0, 0.8]];    // closer three-quarter on the cutaway
const D = [[0.6, 9.8, 22.5], [-1.6, 2.3, 0]];        // front, slightly right: addition + deck
const E = [[-13.6, 6.6, 17.2], [0.6, 2.7, 0]];      // finished house
const STOPS = [
    [0.00, A], [0.12, A2],
    [0.20, B], [0.31, B],
    [0.41, C], [0.56, C],
    [0.65, D], [0.76, D],
    [0.87, E], [1.00, E],
];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const ramp = (p, a, b) => smooth((p - a) / (b - a));
// 0 before a, rises to 1 by b, holds, falls back to 0 between c and d.
const win = (p, a, b, c, d) => Math.min(ramp(p, a, b), 1 - ramp(p, c, d));
const lerp3 = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t];

function camera(p) {
    for (let i = 0; i < STOPS.length - 1; i++) {
        const [p0, s0] = STOPS[i], [p1, s1] = STOPS[i + 1];
        if (p <= p1) {
            const t = smooth((p - p0) / (p1 - p0 || 1));
            return { pos: lerp3(s0[0], s1[0], t), target: lerp3(s0[1], s1[1], t) };
        }
    }
    const last = STOPS[STOPS.length - 1][1];
    return { pos: last[0], target: last[1] };
}

export function chapterAt(p) {
    let idx = 0;
    CHAPTERS.forEach((c, i) => { if (p >= c.start - 1e-6) idx = i; });
    return idx;
}

export function stateAt(p) {
    p = clamp(p);
    return {
        p,
        chapter: chapterAt(p),
        camera: camera(p),
        intro: 1 - ramp(p, 0.0, 0.05),                    // very small settle at the start
        build: ramp(p, 0.006, 0.13),                       // opens on bare stud framing, builds up as you scroll
        // Chapter 2: exterior
        roofLift: win(p, 0.16, 0.24, 0.29, 0.355),          // roof layers separate: metal, underlayment, sheathing
        sidingOffset: win(p, 0.17, 0.26, 0.29, 0.35),       // siding boards peel off one by one
        frames: win(p, 0.16, 0.21, 0.31, 0.36),             // window + door frames warm to copper
        // Chapter 3: interior. While the wall is still closed the rooms reset to bare subfloor,
        // then the wall opens and the floor, fixtures and paint go in, beat by beat.
        cutaway: win(p, 0.355, 0.42, 0.56, 0.62),           // front wall panels slide and fade
        floorFinish: 1 - win(p, 0.33, 0.35, 0.405, 0.47),   // plank rows laid across the kitchen
        furnish: 1 - win(p, 0.33, 0.35, 0.44, 0.535),       // cabinets, counters, fixtures build in
        paint: 1 - win(p, 0.33, 0.35, 0.47, 0.52),          // wall goes from drywall to paint
        cabinets: win(p, 0.50, 0.53, 0.56, 0.59),           // brief warm highlight once it is all in
        // Chapter 4: expand
        addition: win(p, 0.60, 0.65, 0.68, 0.75),           // addition steps out, then settles in
        expandGlow: win(p, 0.61, 0.65, 0.75, 0.80),         // addition + deck highlight
        framing: win(p, 0.63, 0.69, 0.73, 0.78),            // one wall section shows siding, sheathing, studs
        deckBuild: 1 - win(p, 0.575, 0.60, 0.635, 0.74),    // deck boards laid one by one over the joists
        // Chapter 5: the finished home at dusk
        dusk: ramp(p, 0.83, 0.96),
        labels: [
            1 - ramp(p, 0.035, 0.075),                     // "Framing" while the bare studs are showing
            win(p, 0.19, 0.22, 0.31, 0.34),
            win(p, 0.43, 0.46, 0.54, 0.57),
            win(p, 0.65, 0.68, 0.75, 0.78),
        ],
    };
}
