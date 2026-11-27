/*
 * Spark share image.
 *
 * Draws the current card as a 1080x1350 PNG (portrait, good for texts and
 * social posts): the paper card sitting on a small deck, the question, the
 * same paper-cut scene the card shows (from SparkScene.layout), and a small
 * footer with the app's address.
 *
 * Always drawn in the light (daytime) look so shared cards are consistent.
 */
(function () {
    const SITE = 'coachkarle.github.io/spark';
    const OUT_W = 1080, OUT_H = 1350;
    const CARD = { x: 110, y: 80, w: 860, h: 1100, r: 40 };
    const C = {
        table: '#e9dfcd', paper: '#fbf6ec', paper2: '#f3ead9', ink: '#221c15',
        inkSoft: '#6e6353', accent: '#d2452a', shadow: 'rgba(59, 39, 20, '
    };

    const imgCache = {};
    function loadImg(src) {
        if (!imgCache[src]) {
            imgCache[src] = new Promise((resolve, reject) => {
                const im = new Image();
                im.onload = () => resolve(im);
                im.onerror = reject;
                im.src = src;
            });
        }
        return imgCache[src];
    }

    let fiberData = null;
    async function fiberDataUrl() {
        if (fiberData) return fiberData;
        const blob = await (await fetch('art/paper-fiber.webp')).blob();
        fiberData = await new Promise(res => {
            const fr = new FileReader();
            fr.onload = () => res(fr.result);
            fr.readAsDataURL(blob);
        });
        return fiberData;
    }

    // Same filters as index.html, inlined so the SVG works as a standalone image
    const DEFS = (fiber) => `<defs>
        <filter id="pc" x="-15%" y="-40%" width="130%" height="180%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="n"/>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="c"/>
          <feDropShadow in="c" dx="0" dy="-1.6" stdDeviation="2.6" flood-color="#3b2714" flood-opacity="0.42"/>
        </filter>
        <filter id="pe" x="-15%" y="-40%" width="130%" height="180%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="n"/>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
        ${fiber ? `<pattern id="pf" patternUnits="userSpaceOnUse" width="110" height="110"><image href="${fiber}" width="110" height="110"/></pattern>` : ''}
      </defs>`;

    async function hillImage(hill, viewBox, w, h, fiber) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${viewBox[0]} ${viewBox[1]}" preserveAspectRatio="xMidYMax slice">` +
            DEFS(fiber) +
            `<path d="${hill.d}" fill="${hill.colour}" filter="url(#pc)"/>` +
            (fiber ? `<path d="${hill.d}" fill="url(#pf)" filter="url(#pe)" style="mix-blend-mode:multiply"/>` : '') +
            `</svg>`;
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        try {
            return await new Promise((resolve, reject) => {
                const im = new Image();
                im.onload = () => resolve(im);
                im.onerror = reject;
                im.src = url;
            });
        } finally {
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
    }

    // Plain canvas hills, used only if the browser can't draw the SVG version
    function drawHillFallback(ctx, hill, viewBox, box) {
        const s = Math.max(box.w / viewBox[0], box.h / viewBox[1]);
        const ox = box.x + (box.w - viewBox[0] * s) / 2;
        const oy = box.y + box.h - viewBox[1] * s;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(s, s);
        ctx.shadowColor = C.shadow + '0.4)';
        ctx.shadowBlur = 6 * s;
        ctx.shadowOffsetY = -1.6 * s;
        ctx.fillStyle = hill.colour;
        ctx.fill(new Path2D(hill.d));
        ctx.restore();
    }

    // Let the page handle taps between drawing steps
    const breathe = () => new Promise(r => setTimeout(r, 0));

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function wrap(ctx, text, maxW) {
        const words = text.split(/\s+/);
        const lines = [];
        let line = '';
        words.forEach(wd => {
            const test = line ? line + ' ' + wd : wd;
            if (ctx.measureText(test).width > maxW && line) {
                lines.push(line);
                line = wd;
            } else {
                line = test;
            }
        });
        if (line) lines.push(line);
        return lines;
    }

    function withShadow(ctx, blur, offY, alpha, fn) {
        ctx.save();
        ctx.shadowColor = C.shadow + alpha + ')';
        ctx.shadowBlur = blur;
        ctx.shadowOffsetY = offY;
        fn();
        ctx.restore();
    }

    async function drawSprite(ctx, name, it, box, shadow) {
        const im = await loadImg(`art/${name}.webp`);
        const w = box.w * it.w / 100;
        const h = w * im.naturalHeight / im.naturalWidth;
        const x = box.x + box.w * it.left / 100;
        const y = box.y + box.h - box.h * it.bottom / 100 - h;
        if (shadow) withShadow(ctx, 18, 10, 0.24, () => ctx.drawImage(im, x, y, w, h));
        else ctx.drawImage(im, x, y, w, h);
    }

    async function drawStar(ctx, it, box) {
        const im = await loadImg('art/star.webp');
        const w = box.w * it.w / 100;
        const h = w * im.naturalHeight / im.naturalWidth;
        const tmp = document.createElement('canvas');
        tmp.width = Math.ceil(w);
        tmp.height = Math.ceil(h);
        const t = tmp.getContext('2d');
        t.drawImage(im, 0, 0, w, h);
        t.globalCompositeOperation = 'source-in';
        t.fillStyle = it.colour;
        t.fillRect(0, 0, w, h);
        const x = box.x + box.w * it.left / 100;
        const y = box.y + box.h - box.h * it.bottom / 100 - h;
        withShadow(ctx, 4, 2, 0.25, () => ctx.drawImage(tmp, x, y));
    }

    /**
     * @param {{category:string, color:string, question:string}} card
     * @returns {Promise<Blob>} PNG
     */
    async function render(card) {
        if (document.fonts && document.fonts.load) {
            await Promise.all([
                document.fonts.load('500 60px Fraunces'),
                document.fonts.load('700 40px Fraunces'),
                document.fonts.load('italic 400 30px Fraunces'),
                document.fonts.load('700 28px "Hanken Grotesk"'),
                document.fonts.load('600 28px "Hanken Grotesk"')
            ]).catch(() => {});
        }
        const cv = document.createElement('canvas');
        cv.width = OUT_W;
        cv.height = OUT_H;
        const ctx = cv.getContext('2d');

        // Table
        ctx.fillStyle = C.table;
        ctx.fillRect(0, 0, OUT_W, OUT_H);

        // Two cards peeking out underneath, like a deck
        [[-3, -10, 18, C.paper2], [1.8, 8, 8, C.paper]].forEach(([deg, dx, dy, fill]) => {
            ctx.save();
            ctx.translate(CARD.x + CARD.w / 2 + dx, CARD.y + CARD.h / 2 + dy);
            ctx.rotate(deg * Math.PI / 180);
            withShadow(ctx, 30, 12, 0.22, () => {
                roundRect(ctx, -CARD.w / 2, -CARD.h / 2, CARD.w, CARD.h, CARD.r);
                ctx.fillStyle = fill;
                ctx.fill();
            });
            ctx.restore();
        });

        // The card itself, with real paper texture
        withShadow(ctx, 50, 22, 0.32, () => {
            roundRect(ctx, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r);
            ctx.fillStyle = C.paper;
            ctx.fill();
        });
        ctx.save();
        roundRect(ctx, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r);
        ctx.clip();
        try {
            const paper = await loadImg('art/paper.webp');
            ctx.fillStyle = ctx.createPattern(paper, 'repeat');
            ctx.fillRect(CARD.x, CARD.y, CARD.w, CARD.h);
        } catch (e) { /* plain paper is fine */ }

        // Scene: bottom half of the card
        const box = { x: CARD.x, y: CARD.y + CARD.h * 0.5, w: CARD.w, h: CARD.h * 0.5 };
        const L = window.SparkScene.layout(card.category, card.color, card.question, false);
        let fiber = null;
        try { fiber = await fiberDataUrl(); } catch (e) { /* hills without fibres */ }
        await breathe();
        for (const it of L.sky) {
            if (it.kind === 'img') await drawSprite(ctx, it.name, it, box, false);
            else await drawStar(ctx, it, box);
        }
        const drawMotif = async () => {
            await drawSprite(ctx, L.motif.img, L.motif, box, true);
            if (L.motif.light) await drawSprite(ctx, L.motif.light, L.motif, box, false);
        };
        for (let i = 0; i < L.hills.length; i++) {
            await breathe();
            if (L.motif && L.motif.behind === i) await drawMotif();
            try {
                // Extra height above the box so the hills' shadow isn't cut off
                const pad = 40;
                const im = await hillImage(L.hills[i], L.viewBox, box.w, box.h + pad, fiber);
                ctx.drawImage(im, box.x, box.y - pad, box.w, box.h + pad);
            } catch (e) {
                drawHillFallback(ctx, L.hills[i], L.viewBox, box);
            }
        }
        if (L.motif && L.motif.behind >= 4) await drawMotif();
        ctx.restore();

        await breathe();
        // Category label and maker's mark
        const pad = 56;
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = card.color;
        ctx.beginPath();
        ctx.arc(CARD.x + pad + 9, CARD.y + pad + 2, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.inkSoft;
        ctx.font = '700 26px "Hanken Grotesk", system-ui, sans-serif';
        if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
        ctx.fillText(card.category.toUpperCase(), CARD.x + pad + 30, CARD.y + pad + 11);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        ctx.font = 'italic 400 30px Fraunces, Georgia, serif';
        ctx.textAlign = 'right';
        ctx.globalAlpha = 0.6;
        ctx.fillText('Spark', CARD.x + CARD.w - pad, CARD.y + pad + 11);
        ctx.globalAlpha = 1;

        // Question, centred in the top half
        const maxW = CARD.w - 140;
        let size = 66, lines;
        do {
            ctx.font = `500 ${size}px Fraunces, Georgia, serif`;
            lines = wrap(ctx, card.question, maxW);
            size -= 4;
        } while (lines.length > 5 && size > 36);
        size += 4;
        const lh = size * 1.24;
        const top = CARD.y + 130, bottom = CARD.y + CARD.h * 0.5 - 20;
        let y = (top + bottom) / 2 - (lines.length * lh) / 2 + size * 0.8;
        ctx.textAlign = 'center';
        ctx.fillStyle = C.ink;
        lines.forEach(l => {
            ctx.fillText(l, CARD.x + CARD.w / 2, y);
            y += lh;
        });

        // Footer: wordmark and address
        const fy = CARD.y + CARD.h + 92;
        ctx.textAlign = 'left';
        ctx.font = '700 40px Fraunces, Georgia, serif';
        ctx.fillStyle = C.ink;
        ctx.fillText('Spark', CARD.x + 4, fy);
        const sw = ctx.measureText('Spark').width;
        ctx.fillStyle = C.accent;
        const sx = CARD.x + 4 + sw + 14, sy = fy - 30, s = 11;
        ctx.beginPath();
        ctx.moveTo(sx, sy - s); ctx.lineTo(sx + s * 0.28, sy - s * 0.28); ctx.lineTo(sx + s, sy);
        ctx.lineTo(sx + s * 0.28, sy + s * 0.28); ctx.lineTo(sx, sy + s); ctx.lineTo(sx - s * 0.28, sy + s * 0.28);
        ctx.lineTo(sx - s, sy); ctx.lineTo(sx - s * 0.28, sy - s * 0.28); ctx.closePath(); ctx.fill();
        ctx.textAlign = 'right';
        ctx.font = '600 28px "Hanken Grotesk", system-ui, sans-serif';
        ctx.fillStyle = C.inkSoft;
        ctx.fillText(SITE, CARD.x + CARD.w - 4, fy - 4);

        return await new Promise((resolve, reject) =>
            cv.toBlob(b => (b ? resolve(b) : reject(new Error('Could not create image'))), 'image/png'));
    }

    window.SparkShareImage = { render };
})();
