/**
 * Lightweight replacement for the "reveal on scroll", hover-lift and tap effects that used the
 * motion library on every section. Same movements, durations, delays and easing, but:
 * - one shared IntersectionObserver and a few event listeners instead of ~100 animation
 *   components that React had to set up during hydration (that cost ~2.7 s on a slow phone);
 * - animations run through the browser's Web Animations API (what motion uses internally for
 *   opacity/transform), so they stay on the graphics card and never conflict with Tailwind
 *   transition classes.
 *
 * Components only add attributes (rendered on the server, so the first HTML is unchanged):
 *   {...reveal({ y: 24, duration: 0.6, delay: 0 })}  fade + slide in when scrolled into view
 *   {...hover({ y: -4, duration: 0.25 })}             lift while the mouse is over it
 *   {...tap(0.96)}                                     shrink slightly while pressed
 *   data-stagger / data-stagger-item                   see StaggerContainer in ScrollReveal.jsx
 * initMotionLite() is called once in App.jsx.
 */

export const EASE_OUT = 'cubic-bezier(0, 0, 0.58, 1)'; // motion's "easeOut"

const translate = (x, y) => (x && y ? `translateX(${x}px) translateY(${y}px)` : x ? `translateX(${x}px)` : y ? `translateY(${y}px)` : 'none');

/** Hidden until scrolled into view, then fades/slides in once (like whileInView + viewport once). */
export function reveal({ x = 0, y = 0, duration = 0.6, delay = 0 } = {}) {
    return {
        'data-rv': `${x},${y},${duration},${delay}`,
        style: { opacity: 0, transform: translate(x, y) },
    };
}

/** Moves by x/y while hovered with a mouse (like whileHover). */
export function hover({ x = 0, y = 0, duration = 0.2, delay = 0 } = {}) {
    return { 'data-hover': `${x},${y},${duration},${delay}` };
}

/** Scales while pressed (like whileTap). */
export function tap(scale = 0.96) {
    return { 'data-tap': String(scale) };
}

const num = (s) => s.split(',').map(Number);

/**
 * Set the final (visible) inline style without triggering CSS transitions (several elements have
 * Tailwind "transition-all"; a transition would override the animation for its first frames).
 * Reading the computed opacity flushes the style change cheaply (no layout).
 */
function finish(el, styles) {
    const prev = el.style.transition;
    el.style.transition = 'none';
    Object.assign(el.style, styles);
    void getComputedStyle(el).opacity;
    el.style.transition = prev;
}

export function initMotionLite() {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return () => { };
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const canAnimate = typeof Element.prototype.animate === 'function' && !reduced;

    // ---- Reveal on scroll ---------------------------------------------------------------
    const revealEl = (el) => {
        const [x, y, duration, delay] = num(el.dataset.rv);
        // Final state first (no transition), the animation shows the start state during its delay
        finish(el, { opacity: '1', transform: 'none' });
        if (!canAnimate) return;
        el.animate(
            [{ opacity: 0, transform: translate(x, y) }, { opacity: 1, transform: 'none' }],
            { duration: duration * 1000, delay: delay * 1000, easing: EASE_OUT, fill: 'backwards' },
        );
    };

    // ---- Staggered groups (container fades in, items follow one after another) ----------
    const revealGroup = (box) => {
        const [stagger, delay] = num(box.dataset.stagger);
        const items = [...box.querySelectorAll('[data-stagger-item]')].filter((i) => i.closest('[data-stagger]') === box);
        finish(box, { opacity: '1' });
        items.forEach((i) => finish(i, { opacity: '1', transform: 'none' }));
        if (!canAnimate) return;
        box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: EASE_OUT, fill: 'backwards' });
        items.forEach((item, i) => {
            const y = Number(item.dataset.staggerItem) || 0;
            item.animate(
                [{ opacity: 0, transform: translate(0, y) }, { opacity: 1, transform: 'none' }],
                { duration: 650, delay: (delay + i * stagger) * 1000, easing: EASE_OUT, fill: 'backwards' },
            );
        });
    };

    const onIntersect = (handler) => (entries, observer) => {
        for (const e of entries) {
            if (!e.isIntersecting) continue;
            observer.unobserve(e.target); // once
            handler(e.target);
        }
    };
    const ioReveal = new IntersectionObserver(onIntersect(revealEl), { rootMargin: '-40px' });
    const ioGroup = new IntersectionObserver(onIntersect(revealGroup), { rootMargin: '-60px' });

    // ---- Hover lift (mouse only, like motion) and tap ---------------------------------
    const hoverAnims = new WeakMap();
    const moveTo = (el, x, y, duration, delay) => {
        if (!canAnimate) return;
        const from = getComputedStyle(el).translate;
        hoverAnims.get(el)?.cancel();
        const to = `${x}px ${y}px`;
        const anim = el.animate([{ translate: from === 'none' ? '0px 0px' : from }, { translate: to }], { duration: duration * 1000, delay: delay * 1000, easing: EASE_OUT, fill: 'both' });
        hoverAnims.set(el, anim);
    };
    const onEnter = (e) => {
        if (e.pointerType === 'touch') return;
        const [x, y, d, delay] = num(e.currentTarget.dataset.hover);
        moveTo(e.currentTarget, x, y, d, delay);
    };
    const onLeave = (e) => {
        if (e.pointerType === 'touch') return;
        const [, , d, delay] = num(e.currentTarget.dataset.hover);
        moveTo(e.currentTarget, 0, 0, d, delay);
    };
    const tapAnims = new WeakMap();
    const press = (el, scale) => {
        if (!canAnimate) return;
        tapAnims.get(el)?.cancel();
        const from = getComputedStyle(el).scale;
        tapAnims.set(el, el.animate([{ scale: from === 'none' ? '1' : from }, { scale: String(scale) }], { duration: 120, easing: EASE_OUT, fill: 'both' }));
    };
    const onDown = (e) => press(e.currentTarget, Number(e.currentTarget.dataset.tap));
    const onUp = (e) => press(e.currentTarget, 1);

    // ---- Pick up elements (now and when React adds new ones) ----------------------------
    const seen = new WeakSet();
    const scan = () => {
        document.querySelectorAll('[data-rv],[data-stagger],[data-hover],[data-tap]').forEach((el) => {
            if (seen.has(el)) return;
            seen.add(el);
            if (el.dataset.rv) ioReveal.observe(el);
            if (el.dataset.stagger) ioGroup.observe(el);
            if (el.dataset.hover) {
                el.addEventListener('pointerenter', onEnter);
                el.addEventListener('pointerleave', onLeave);
            }
            if (el.dataset.tap) {
                el.addEventListener('pointerdown', onDown);
                el.addEventListener('pointerup', onUp);
                el.addEventListener('pointerleave', onUp);
            }
        });
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
        mo.disconnect();
        ioReveal.disconnect();
        ioGroup.disconnect();
    };
}
