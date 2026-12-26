import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Single centralized GSAP ScrollTrigger registration point across CivicLens.
 * Keeps `SmoothScrollProvider` (single Lenis RAF loop driven by `gsap.ticker`)
 * and landing scroll triggers synchronized without duplicate plugin calls.
 */
if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export { gsap, ScrollTrigger };
