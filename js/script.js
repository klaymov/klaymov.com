// Dot-matrix screens on the project cards. Each one plays for a few seconds
// when it comes into view, then rests and plays again on hover or focus.
(() => {
    const LEVELS = 12;          // brightness steps, each pre-rendered as a sprite
    const INTRO = 4500;         // ms; under 5s, so no pause control is needed
    const FRAME = 1000 / 30;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fract = (n) => n - Math.floor(n);
    const hash = (n) => fract(Math.sin(n * 127.1) * 43758.5453);

    // (x, y, t) => brightness 0..1, with 0,0 at the centre of the screen
    const scenes = {
        // Download arrow, with files streaming down on both sides
        quicks(x, y, t) {
            const ax = Math.abs(x + 0.5);
            const shaft = ax < 2 && y >= -10 && y < 0;
            const head = y >= -1 && y < 6 && ax < 6 - y;
            const tray = (y >= 8 && y < 10 && ax < 10) || (y >= 4 && y < 10 && ax >= 8 && ax < 10);
            if (shaft || head || tray) return 1;
            if (ax < 12 || hash(x) > 0.6) return 0;
            const span = 44;
            const front = (t * (6 + hash(x) * 20) + hash(x + 9) * span) % span;
            const behind = front - (y + 18);
            return behind < 0 || behind > 9 ? 0 : 0.7 * (1 - behind / 10);
        },

        // Round video message with a voice waveform running through it
        voxu(x, y, t) {
            const d = Math.hypot(x + 0.5, y + 0.5);
            if (d >= 11 && d < 12.2) return 1;
            if (d >= 9.5 && d < 14) return 0;
            if (((x % 2) + 2) % 2 !== 0) return 0;
            const inside = d < 9.5;
            const swing = Math.abs(Math.sin(x * 0.53 + 0.9 + t * 2.1) * Math.cos(x * 0.17 - t * 1.3));
            const size = inside ? 1 + 7 * swing : 1 + 5 * swing;
            return Math.abs(y + 0.5) < size ? (inside ? 1 : 0.45) : 0;
        },

        // Price line with a dithered area under it
        rates(x, y, t) {
            const p = x + t * 5;
            const line = Math.round(-1 - x * 0.1 + 3 * Math.sin(p * 0.16) + 2 * Math.sin(p * 0.41) + Math.sin(p * 0.9));
            const below = y - line;
            if (below === 0 || below === 1) return 1;
            if (below < 0 || (x + y) % 2 !== 0) return 0;
            return Math.max(0, 0.5 - below * 0.03);
        },

        // Photo of a sun over hills; a filter slides across and inverts it
        creu(x, y, t) {
            const ax = Math.abs(x + 0.5);
            const ay = Math.abs(y + 0.5);
            if (ax > 13 || ay > 11) {
                // Sparkles around the frame
                const seed = hash(x * 31 + y * 7);
                return seed > 0.93 ? 0.7 * Math.abs(Math.sin(t * 1.5 + seed * 400)) : 0;
            }
            if (ax > 12 || ay > 10) return 1;
            if (ax > 11 || ay > 9) return 0;
            const sun = Math.hypot(x - 5.5, y + 4.5) < 2.7;
            const hills = y > Math.min(Math.abs(x + 4) - 2, Math.abs(x - 5) + 2);
            const edge = Math.round(8 * Math.sin(0.25 + t * 1.1));
            if (x === edge) return 0;
            const lit = sun || hills;
            return x < edge ? (lit ? 1 : 0) : (lit ? 0 : 0.6);
        },
    };

    const dot = (g, cx, cy, radius, color) => {
        g.fillStyle = color;
        g.beginPath();
        g.arc(cx, cy, radius, 0, Math.PI * 2);
        g.fill();
    };

    const layer = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

    const setup = (canvas) => {
        const card = canvas.closest('.card');
        const scene = scenes[canvas.dataset.scene];
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let cell, halfCols, halfRows, unlit, sprites;
        let clock = 0;
        let introLeft = reduced.matches ? 0 : INTRO;
        let active = false;
        let visible = false;
        let last = 0;
        let raf = 0;

        const resize = () => {
            const ratio = Math.min(devicePixelRatio || 1, 2);
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            canvas.width = w * ratio;
            canvas.height = h * ratio;
            // Always at least 28 dots across, so the picture fits narrow screens
            cell = Math.min(6, w / 28) * ratio;
            halfCols = Math.ceil(canvas.width / 2 / cell);
            halfRows = Math.ceil(canvas.height / 2 / cell);

            const size = Math.ceil(cell);
            sprites = Array.from({ length: LEVELS + 1 }, (_, i) => {
                const s = layer(size, size);
                const k = i / LEVELS;
                dot(s.getContext('2d'), size / 2, size / 2, cell * (0.15 + 0.23 * k), `rgba(243, 243, 243, ${0.15 + 0.85 * k})`);
                return s;
            });

            unlit = layer(canvas.width, canvas.height);
            const g = unlit.getContext('2d');
            each((px, py) => dot(g, px + cell / 2, py + cell / 2, cell * 0.13, '#212121'));
        };

        const each = (fn) => {
            for (let x = -halfCols; x < halfCols; x++) {
                for (let y = -halfRows; y < halfRows; y++) {
                    fn(canvas.width / 2 + x * cell, canvas.height / 2 + y * cell, x, y);
                }
            }
        };

        const draw = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(unlit, 0, 0);
            each((px, py, x, y) => {
                const level = Math.round(scene(x, y, clock / 1000) * LEVELS);
                if (level > 0) ctx.drawImage(sprites[level], px, py);
            });
        };

        const playing = () => visible && !reduced.matches && (active || introLeft > 0);

        const tick = (now) => {
            raf = 0;
            const dt = now - last;
            if (dt >= FRAME - 2) {
                last = now;
                const step = Math.min(dt, 50);
                clock += step;
                introLeft -= step;
                draw();
            }
            wake();
        };

        const wake = () => {
            if (!raf && playing()) raf = requestAnimationFrame(tick);
        };

        const setActive = (on) => {
            active = on;
            wake();
        };

        card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') setActive(true); });
        card.addEventListener('pointerleave', () => setActive(false));
        card.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) setActive(true); });
        card.addEventListener('focusout', () => setActive(false));

        new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            wake();
        }).observe(canvas);

        new ResizeObserver(() => {
            resize();
            draw();
        }).observe(canvas);
    };

    document.querySelectorAll('.screen').forEach(setup);
})();
