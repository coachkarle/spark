/*
 * Spark paper scenes.
 *
 * Every card gets a small layered paper landscape at the bottom:
 *   - four hills, cut in code: each card's hills are shaped differently
 *     (seeded from the question), with slightly rough hand-cut edges and a
 *     shadow on the layer behind (#papercut filter in index.html). Real
 *     paper fibres (art/paper-fiber.webp) are multiplied over each layer.
 *   - one hand-made paper motif per category (art/*.webp), seated on a hill
 *   - clouds or stars in the sky
 *
 * The same question always gets the same scene.
 */
(function () {
    const W = 300;
    const H = 170;

    // ---------- helpers ----------
    function hexToRgb(hex) {
        const n = parseInt(hex.replace('#', ''), 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function mix(a, b, t) {
        const A = hexToRgb(a), B = hexToRgb(b);
        return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
    }
    function hash(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }
    function rng(seed) {
        let s = seed || 1;
        return () => {
            s = (s + 0x6D2B79F5) | 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const between = (r, a, b) => a + r() * (b - a);

    // ---------- hills ----------
    // A smooth hill line across the full width, closed down to the bottom.
    function hillParams(r, baseY, amp) {
        return {
            baseY, amp,
            f1: 0.6 + r() * 1.2, f2: 1.6 + r() * 1.6,
            p1: r() * Math.PI * 2, p2: r() * Math.PI * 2
        };
    }
    // y of the hill's top edge at x (viewBox units, y grows downward)
    function hillY(h, x) {
        const u = x / W;
        return h.baseY + Math.sin(u * Math.PI * h.f1 + h.p1) * h.amp + Math.sin(u * Math.PI * h.f2 + h.p2) * h.amp * 0.35;
    }
    function hillPath(h) {
        const pts = [];
        for (let x = -20; x <= W + 20; x += 20) pts.push([x, hillY(h, x)]);
        let d = `M${pts[0][0]},${pts[0][1].toFixed(1)}`;
        for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], e = pts[i + 2] || c;
            d += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)},${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)},${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0]},${c[1].toFixed(1)}`;
        }
        return d + ` L${W + 20},${H + 10} L-20,${H + 10} Z`;
    }

    function hillColours(base, dark) {
        if (dark) {
            return [
                mix(base, '#2a241f', 0.55),
                mix(base, '#2a241f', 0.35),
                mix(base, '#14110f', 0.25),
                mix(base, '#14110f', 0.5)
            ];
        }
        return [
            mix(base, '#fbf6ec', 0.62),
            mix(base, '#fbf6ec', 0.32),
            base,
            mix(base, '#1f1b16', 0.22)
        ];
    }

    // Hill crests sit at these heights (% of the scene, from the bottom),
    // so motifs can be seated on them.
    const CRESTS = [60, 46, 32, 18];
    const AMPS = [16, 12, 9, 6];

    function hillSvg(d, colour) {
        return `<svg class="scene-layer" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">` +
            `<path d="${d}" fill="${colour}" filter="url(#papercut)"/>` +
            `<path d="${d}" fill="url(#paper-fiber)" filter="url(#papercut-edge)" class="scene-fiber"/>` +
            `</svg>`;
    }

    // ---------- motifs ----------
    /*
     *   img      art/<img>.webp (null = no motif, just sky and hills)
     *   light    optional lit layer drawn exactly over the motif (glows at night)
     *   w        width (% of scene width)
     *   bottom   distance from the scene's bottom edge (%)
     *   x        [min, max] left position (%)
     *   behind   hill layer it sits behind (0 = behind all hills, 4 = in front)
     *   glow     stays bright at night (moon)
     *   sky      'clouds' | 'stars'
     */
    const MOTIFS = {
        //                    image      width  default  x range    behind  how it sits          image h/w
        'Light & Fun':       { img: 'sun',     w: 30, bottom: 42, x: [8, 62],  behind: 0, sit: 'rise',   aspect: 1.01, sky: 'clouds' },
        'Nostalgia':         { img: 'tree',    w: 27, bottom: 45, x: [8, 64],  behind: 1, sit: 'ground', aspect: 1.20, sink: 0.08, sky: 'clouds' },
        'Deep & Meaningful': { img: 'moon',    w: 16, bottom: 60, x: [10, 72], behind: 0, sit: 'float',  aspect: 1.22, glow: true, sky: 'stars' },
        'Family Time':       { img: 'house',   w: 26, bottom: 40, x: [10, 64], behind: 1, sit: 'ground', aspect: 0.91, sink: 0.08, sky: 'clouds' },
        'Connection':        { img: 'bench',   w: 32, bottom: 44, x: [8, 60],  behind: 1, sit: 'ground', aspect: 1.05, sink: 0.06, sky: 'clouds', light: 'bench-glow' },
        'Road Trip':         { img: 'road',    w: 36, bottom: -3, x: [22, 44], behind: 4, sit: 'front',  aspect: 1.03, sky: 'clouds' },
        'Holiday Dinner':    { img: 'pines',   w: 36, bottom: 25, x: [6, 58],  behind: 2, sit: 'ground', aspect: 0.92, sink: 0.10, sky: 'stars' },
        'Future':            { img: 'planet',  w: 34, bottom: 55, x: [6, 58],  behind: 0, sit: 'float',  aspect: 0.69, sky: 'stars' },
        'Big Ideas':         { img: 'signpost', w: 25, bottom: 45, x: [10, 64], behind: 1, sit: 'ground', aspect: 1.25, sink: 0.08, sky: 'clouds' },
        'Silly & Random':    { img: 'balloon', w: 15, bottom: 52, x: [10, 74], behind: 1, sit: 'float',  aspect: 1.41, sky: 'clouds' },
        'My Questions':      { img: null,      w: 30, bottom: 0,  x: [20, 50], behind: 0, sit: 'none',   aspect: 1,    sky: 'clouds' }
    };

    /*
     * Seating a motif on the hills.
     * The scene box is about 1.5x as wide as it is tall, and the hills are
     * drawn "slice" style into it, so a % position maps to viewBox x like this.
     */
    const BOX_RATIO = 1.5;
    const toViewX = pct => W / 2 + (pct / 100 - 0.5) * BOX_RATIO * H;
    // Height of a hill's top edge above the bottom of the scene, in %
    const groundAt = (hill, pct) => (H - hillY(hill, toViewX(pct))) / H * 100;
    // Highest point of that hill across the middle of the motif's width
    function highestUnder(hill, left, w) {
        let top = 0;
        for (let i = 0; i <= 8; i++) top = Math.max(top, groundAt(hill, left + w * (0.15 + 0.7 * i / 8)));
        return top;
    }

    function placeMotif(r, m, hills) {
        const h = m.w * BOX_RATIO * m.aspect;            // motif height, % of scene
        const front = hills[Math.min(m.behind, 3)];      // the hill in front of it
        // Try a spread of spots; for anything that stands on a hill, prefer
        // the low ones (picked at random among the best few, for variety).
        const spots = [];
        for (let i = 0; i < 10; i++) {
            const left = m.x[0] + (m.x[1] - m.x[0]) * (i + r()) / 10;
            spots.push({ left, ground: highestUnder(front, left, m.w) });
        }
        if (m.sit === 'ground' || m.sit === 'rise') spots.sort((a, b) => a.ground - b.ground);
        const pick = (m.sit === 'ground' || m.sit === 'rise')
            ? spots[Math.floor(r() * 3)]
            : spots[Math.floor(r() * spots.length)];
        let bottom;
        if (m.sit === 'ground') bottom = pick.ground - (m.sink || 0.08) * h;      // base just tucked behind the hill
        else if (m.sit === 'rise') bottom = pick.ground - 0.36 * h;               // about two-thirds showing
        else if (m.sit === 'float') bottom = Math.max(m.bottom, pick.ground + 4); // clear of the hilltop
        else bottom = m.bottom;
        // Keep it inside the scene (below the question)
        if (m.sit !== 'front') bottom = Math.min(bottom, 99 - h);
        return { left: pick.left, bottom, height: h };
    }

    function sky(r, kind, motifLeft, motifW, starColour) {
        // Sky details go on the opposite side of the motif so they don't collide
        const motifCentre = motifLeft + motifW / 2;
        const side = motifCentre > 50 ? [4, 38] : [56, 84];
        const items = [];
        if (kind === 'clouds') {
            items.push({ kind: 'img', name: 'cloud-1', left: between(r, side[0], side[1]), bottom: between(r, 66, 78), w: between(r, 17, 22) });
            if (r() > 0.45) {
                items.push({ kind: 'img', name: 'cloud-2', left: between(r, 4, 82), bottom: between(r, 86, 92), w: between(r, 10, 13) });
            }
        } else {
            const n = 2 + Math.floor(r() * 2);
            for (let i = 0; i < n; i++) {
                const x = i === 0 ? between(r, side[0], side[1]) : between(r, 4, 92);
                if (Math.abs(x - motifCentre) < motifW / 2 + 4) continue;
                items.push({ kind: 'star', colour: starColour, left: x, bottom: between(r, 70, 92), w: between(r, 3.5, 6) });
            }
        }
        return items;
    }

    /*
     * The scene as plain data, so the card (HTML) and the share image (canvas)
     * draw exactly the same thing. Positions are % of the scene box.
     */
    function layout(category, color, seedText, dark) {
        const r = rng(hash(category + '|' + seedText));
        const m = MOTIFS[category] || MOTIFS['Light & Fun'];
        const colours = hillColours(color, dark);
        const starColour = dark ? '#f3e2bd' : mix(color, '#ffffff', 0.15);
        const params = [];
        for (let i = 0; i < 4; i++) params.push(hillParams(r, H * (1 - CRESTS[i] / 100), AMPS[i]));
        const spot = m.img ? placeMotif(r, m, params) : { left: between(r, m.x[0], m.x[1]), bottom: 0, height: 0 };
        const skyItems = sky(r, m.sky, spot.left, m.img ? m.w : 0, starColour);
        const hills = params.map((p, i) => ({ d: hillPath(p), colour: colours[i] }));
        const motif = m.img
            ? { img: m.img, light: m.light || null, glow: !!m.glow, left: spot.left, bottom: spot.bottom, w: m.w, behind: m.behind, height: spot.height }
            : null;
        return { viewBox: [W, H], sky: skyItems, hills, motif, hillParams: params };
    }

    const pct = v => v.toFixed(1) + '%';
    function imgTag(name, cls, it) {
        return `<img class="${cls}" src="art/${name}.webp" alt="" draggable="false" style="left:${pct(it.left)};bottom:${pct(it.bottom)};width:${pct(it.w)}">`;
    }

    function render(category, color, seedText, dark) {
        const L = layout(category, color, seedText, dark);
        let html = L.sky.map(it => it.kind === 'img'
            ? imgTag(it.name, 'scene-sky', it)
            // Stars are tinted paper (masked), so they show on a light card too
            : `<span class="scene-star" style="--c:${it.colour};left:${pct(it.left)};bottom:${pct(it.bottom)};width:${pct(it.w)}"></span>`
        ).join('');
        let motif = '';
        if (L.motif) {
            motif = imgTag(L.motif.img, 'scene-motif' + (L.motif.glow ? ' glow' : ''), L.motif);
            // A separate layer for anything lit (the lamp's glass), so it can glow at night
            if (L.motif.light) motif += imgTag(L.motif.light, 'scene-light', L.motif);
        }
        L.hills.forEach((h, i) => {
            if (L.motif && L.motif.behind === i) html += motif;
            html += hillSvg(h.d, h.colour);
        });
        if (L.motif && L.motif.behind >= 4) html += motif;
        return `<div class="card-scene" aria-hidden="true">${html}</div>`;
    }

    window.SparkScene = { render, layout, motifs: MOTIFS, _debug: { hillParams, hillY, highestUnder, rng, CRESTS, AMPS, BOX_RATIO } };
})();
