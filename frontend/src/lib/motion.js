/**
 * Scroll behaviour that respects the device setting "reduce motion" (brief 5.1 / 9.6).
 * CSS `scroll-behavior` already does this, but JavaScript calls with behavior: 'smooth'
 * would ignore it, so every scroll call uses this helper.
 */
export const scrollBehavior = () => {
    if (typeof window === 'undefined' || !window.matchMedia) return 'smooth';
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
};
