/**
 * BackgroundFX — Parallax Background for AlumnusTrace
 * ─────────────────────────────────────────────────────
 * Floating dots, crossing lines, and ambient orbs in the BACKGROUND
 * that subtly shift direction based on cursor position.
 * Nothing rendered on top of content — purely atmospheric.
 * Palette: Teal / Cyan (#2f7f89 · #4ba9b3 · #78c7c9)
 */
;(function BackgroundFX() {
    'use strict';

    const prefersReduced =
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    const canvas = document.getElementById('cursorCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    /* ── Palette ───────────────────────────────────────────────── */
    const C = {
        dot:    [75, 169, 179],    // #4ba9b3
        ring:   [120, 199, 201],   // #78c7c9
        line:   [122, 166, 172],   // muted teal
        glow1:  [160, 232, 215],   // mint
        glow2:  [186, 220, 255],   // sky
    };

    /* ── State ─────────────────────────────────────────────────── */
    let normX = 0, normY = 0;           // cursor: -1…1 from center
    let smoothX = 0, smoothY = 0;       // lerped
    let w = 0, h = 0, frame = 0;

    const floaters = [];
    const lines = [];

    /* ── Canvas ────────────────────────────────────────────────── */
    function resize() {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        w = innerWidth; h = innerHeight;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        seed();
    }

    /* ── Seed elements ─────────────────────────────────────────── */
    function seed() {
        floaters.length = 0;
        const count = Math.min(Math.floor((w * h) / 9000), 160);
        for (let i = 0; i < count; i++) {
            const depth = 0.1 + Math.random() * 0.9;
            floaters.push({
                bx: Math.random() * w,
                by: Math.random() * h,
                size: 0.4 + Math.random() * (depth * 3),
                depth,
                phase: Math.random() * Math.PI * 2,
                drift: 0.2 + Math.random() * 0.6,
                alpha: 0.06 + depth * 0.18,
                type: Math.random() < 0.12 ? 'ring'
                    : Math.random() < 0.06 ? 'cross' : 'dot',
            });
        }

        lines.length = 0;
        const lineCount = Math.floor(6 + (w / 300));
        for (let i = 0; i < lineCount; i++) {
            lines.push({
                x: (i / lineCount) * w * 1.4 - w * 0.2 + (Math.random() - 0.5) * 120,
                angle: Math.PI * 0.22 + (Math.random() - 0.5) * 0.35,
                depth: 0.12 + Math.random() * 0.35,
                alpha: 0.025 + Math.random() * 0.04,
                len: Math.max(w, h) * 1.8,
            });
        }
    }

    /* ── Draw ──────────────────────────────────────────────────── */
    function rgba(c, a) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

    function drawGlow() {
        const gx = w * 0.5 + smoothX * 140;
        const gy = h * 0.38 + smoothY * 90;
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 380);
        g.addColorStop(0,   rgba(C.glow1, 0.07));
        g.addColorStop(0.4, rgba(C.glow2, 0.035));
        g.addColorStop(1,   'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(gx - 380, gy - 380, 760, 760);

        // Secondary glow opposite side
        const g2x = w * 0.5 - smoothX * 80;
        const g2y = h * 0.6 - smoothY * 60;
        const g2 = ctx.createRadialGradient(g2x, g2y, 0, g2x, g2y, 280);
        g2.addColorStop(0,   rgba(C.glow2, 0.045));
        g2.addColorStop(1,   'rgba(255,255,255,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(g2x - 280, g2y - 280, 560, 560);
    }

    function drawLines() {
        for (const ln of lines) {
            const ox = smoothX * ln.depth * 35;
            const oy = smoothY * ln.depth * 25;
            const x = ln.x + ox;
            const cos = Math.cos(ln.angle);
            const sin = Math.sin(ln.angle);
            const half = ln.len / 2;

            ctx.beginPath();
            ctx.strokeStyle = rgba(C.line, ln.alpha);
            ctx.lineWidth = 0.7;
            ctx.moveTo(x - cos * half, 0 - sin * half + oy);
            ctx.lineTo(x + cos * half, h + sin * half + oy);
            ctx.stroke();
        }
    }

    function drawFloaters() {
        for (const f of floaters) {
            const ox = smoothX * f.depth * 45;
            const oy = smoothY * f.depth * 45;
            const dx = Math.sin(frame * 0.004 * f.drift + f.phase) * 10;
            const dy = Math.cos(frame * 0.003 * f.drift + f.phase) * 8;
            const x = f.bx + ox + dx;
            const y = f.by + oy + dy;

            ctx.beginPath();
            if (f.type === 'ring') {
                ctx.strokeStyle = rgba(C.ring, f.alpha * 0.6);
                ctx.lineWidth = 0.7;
                ctx.arc(x, y, f.size * 4, 0, Math.PI * 2);
                ctx.stroke();
            } else if (f.type === 'cross') {
                const s = f.size * 3;
                ctx.strokeStyle = rgba(C.ring, f.alpha * 0.45);
                ctx.lineWidth = 0.6;
                ctx.moveTo(x - s, y); ctx.lineTo(x + s, y);
                ctx.moveTo(x, y - s); ctx.lineTo(x, y + s);
                ctx.stroke();
            } else {
                ctx.fillStyle = rgba(C.dot, f.alpha);
                ctx.arc(x, y, f.size, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    /* ── Main loop ────────────────────────────────────────────── */
    function loop() {
        ctx.clearRect(0, 0, w, h);
        smoothX += (normX - smoothX) * 0.035;
        smoothY += (normY - smoothY) * 0.035;

        drawGlow();
        drawLines();
        drawFloaters();
        updateOrbs();

        frame++;
        requestAnimationFrame(loop);
    }

    /* ── Parallax HTML orbs ───────────────────────────────────── */
    const orbs = document.querySelectorAll('.ambient-orb');
    const orbFactors = [0.35, 0.55, 0.2];
    function updateOrbs() {
        orbs.forEach((orb, i) => {
            const f = orbFactors[i] || 0.3;
            orb.style.transform =
                `translate3d(${smoothX * f * 55}px, ${smoothY * f * 55}px, 0)`;
        });
    }

    /* ── Events ───────────────────────────────────────────────── */
    addEventListener('resize', resize);
    addEventListener('pointermove', (e) => {
        normX = (e.clientX / innerWidth  - 0.5) * 2;   // -1…1
        normY = (e.clientY / innerHeight - 0.5) * 2;
    }, { passive: true });
    addEventListener('pointerleave', () => { normX = 0; normY = 0; });

    /* ── Boot ─────────────────────────────────────────────────── */
    resize();
    if (!prefersReduced) {
        orbs.forEach(o => { o.style.animation = 'none'; o.style.transition = 'transform 0s'; });
        requestAnimationFrame(loop);
    }
})();


/**
 * ScrollReveal — Intersection Observer for entrance animations
 */
;(function ScrollReveal() {
    'use strict';
    const items = document.querySelectorAll('.scroll-reveal, .scroll-reveal-child');
    if (!items.length) return;

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    items.forEach((el) => observer.observe(el));

    const hint = document.getElementById('scrollHint');
    if (hint) {
        const hide = () => {
            if (window.scrollY > 80) {
                hint.classList.add('is-hidden');
                window.removeEventListener('scroll', hide);
            }
        };
        window.addEventListener('scroll', hide, { passive: true });
    }
})();

/**
 * Floating Search Bar — Show/hide based on table visibility
 */
;(function FloatingSearchToggle() {
    'use strict';
    const bar = document.getElementById('floatingSearchBar');
    const table = document.getElementById('view-table');
    if (!bar || !table) return;

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                bar.classList.add('is-visible');
            } else {
                bar.classList.remove('is-visible');
            }
        });
    }, { threshold: 0.05, rootMargin: '0px 0px -60px 0px' });

    observer.observe(table);
})();
