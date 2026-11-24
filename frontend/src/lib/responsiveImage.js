/**
 * Responsive WebP versions of the built-in photos (public/images/opt, made from the originals).
 * The browser picks the smallest file that is still sharp for the screen. The original JPEG/PNG
 * stays as `src`, so the image looks the same everywhere. Images uploaded in the admin panel
 * (or any other address) are returned unchanged.
 */
const VARIANTS = {
    '/images/luxury_camper_hero.jpg': [480, 768, 1080, 1376],
    '/images/hero_motorhome_handover.jpg': [480, 768, 1080, 1376],
    '/images/camper_digital_cockpit.jpg': [480, 768, 1080, 1200],
    '/images/luxury_cockpit_tablet.jpg': [480, 768, 1080, 1200],
    '/images/cvb_office_logo.png': [96, 192],
};

export function responsiveImage(src, sizes) {
    const widths = VARIANTS[src];
    if (!widths) return { src };
    const base = src.replace(/^\/images\//, '/images/opt/').replace(/\.(jpe?g|png)$/i, '');
    return {
        src,
        srcSet: widths.map((w) => `${base}-${w}.webp ${w}w`).join(', '),
        sizes,
    };
}
