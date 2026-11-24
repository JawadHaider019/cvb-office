/**
 * Sizes the pulsing halo of the main buttons (see .animate-cta-pulse in globals.css):
 * the halo is 14 px larger than its button on every side and starts at the button's own size,
 * so its start scale depends on the button's width and height.
 *
 * Sizes come from ResizeObserver (delivered after the browser's own layout), never from reading
 * offsetWidth directly: reading layout values right after React has changed the page would force
 * an extra full-page layout, which on this page costs up to ~2 s on a slow phone.
 */
const SPREAD = 14;

function apply(el, w, h) {
    if (!w || !h) return;
    el.style.setProperty('--cta-sx0', (w / (w + 2 * SPREAD)).toFixed(4));
    el.style.setProperty('--cta-sy0', (h / (h + 2 * SPREAD)).toFixed(4));
}

/** Watch all pulsing buttons (now and later ones). Returns a cleanup function. */
export function watchCtaHalos() {
    if (typeof window === 'undefined' || typeof ResizeObserver === 'undefined') return () => { };
    const ro = new ResizeObserver((entries) => {
        for (const e of entries) {
            const box = e.borderBoxSize?.[0];
            apply(e.target, box ? box.inlineSize : e.contentRect.width, box ? box.blockSize : e.contentRect.height);
        }
    });
    const observed = new WeakSet();
    const scan = () => document.querySelectorAll('.animate-cta-pulse').forEach((el) => {
        if (observed.has(el)) return;
        observed.add(el);
        ro.observe(el);
    });
    scan();
    // Buttons can appear later (e.g. after leaving the admin view)
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
        ro.disconnect();
        mo.disconnect();
    };
}
