import React from 'react';

/**
 * Soft ambient glow, drawn as a radial gradient instead of `filter: blur()`.
 *
 * It replaces `<div class="rounded-full bg-[color]/alpha blur-[Npx]">` with the same look:
 * a CSS blur of N px is a Gaussian with standard deviation N, so the shape fades out over about
 * 2·N px around its edge. The gradient below uses exactly that falloff (97.7 %, 84 %, 50 %,
 * 16 %, 2 % at −2σ … +2σ from the edge) on an area extended by 2·N px on every side.
 * Painting a gradient costs almost nothing; a 100–160 px blur on a large element is one of the
 * most expensive things a browser can paint (it was blocking the page for over a second).
 *
 * Props: className (position only), width/height of the original shape in px,
 * color (hex), alpha (0–1, the Tailwind /NN value), blur (the original blur radius in px).
 */
const PHI = [0.977, 0.841, 0.5, 0.159, 0.023]; // normal CDF at +2, +1, 0, −1, −2 σ

function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ');
}

export const Glow = ({ className = '', width, height, color, alpha = 1, blur }) => {
    const rx = width / 2 + 2 * blur;
    const ry = height / 2 + 2 * blur;
    // Where the original edge lies (50 % intensity), as a fraction of the gradient radius
    const edge = ((width / 2) / rx + (height / 2) / ry) / 2;
    const sigma = blur / ((rx + ry) / 2);
    const rgb = hexToRgb(color);
    const stops = [`rgba(${rgb}, ${(alpha * PHI[0]).toFixed(4)}) 0%`];
    [-2, -1, 0, 1, 2].forEach((k, i) => {
        const at = Math.min(100, Math.max(0, (edge + k * sigma) * 100));
        stops.push(`rgba(${rgb}, ${(alpha * PHI[i]).toFixed(4)}) ${at.toFixed(2)}%`);
    });
    stops.push(`rgba(${rgb}, 0) 100%`);
    return (
        <div aria-hidden="true" className={`pointer-events-none ${className}`} style={{ width, height }}>
            <div
                style={{
                    position: 'absolute',
                    inset: -2 * blur,
                    background: `radial-gradient(ellipse closest-side, ${stops.join(', ')})`,
                }}
            />
        </div>
    );
};

export default Glow;
