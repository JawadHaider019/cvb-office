import React from 'react';
import { reveal } from '../lib/motionLite';

/**
 * Fade/slide in when scrolled into view (once). Same props and defaults as before; the animation
 * now runs through lib/motionLite.js (one shared observer instead of one motion component each).
 */
export const ScrollReveal = ({ children, delay = 0, direction = 'up', distance = 24, duration = 0.6, className = '' }) => {
    const offset = {
        up: { x: 0, y: distance },
        down: { x: 0, y: -distance },
        left: { x: distance, y: 0 },
        right: { x: -distance, y: 0 },
    }[direction] || { x: 0, y: 0 };
    return (<div className={className} {...reveal({ ...offset, duration, delay })}>
      {children}
    </div>);
};

/** Fades in, then reveals its StaggerItems one after another (staggerDelay apart). */
export const StaggerContainer = ({ children, className = '', staggerDelay = 0.12, delay = 0 }) => (<div className={className} data-stagger={`${staggerDelay},${delay}`} style={{ opacity: 0 }}>
    {children}
  </div>);

/** One item of a StaggerContainer: slides up by yOffset px and fades in (0.65 s). */
export const StaggerItem = ({ children, className = '', yOffset = 28 }) => (<div className={className} data-stagger-item={yOffset} style={{ opacity: 0, transform: `translateY(${yOffset}px)` }}>
    {children}
  </div>);
