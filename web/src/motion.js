// GSAP motion. Only transform and opacity, each animation plays once, and nothing moves under prefers-reduced-motion.
import { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const played = new Set(); // keys of animations already shown in this session

// Fades and lifts the children matching `selector` inside the returned ref, once per key.
export function useStaggerIn(key, selector = '[data-stagger]', deps = []) {
  const scope = useRef(null);
  useGSAP(
    () => {
      if (!key || played.has(key) || reducedMotion()) return;
      const items = scope.current?.querySelectorAll(selector);
      if (!items?.length) return;
      played.add(key);
      gsap.from(items, { opacity: 0, y: 8, duration: 0.35, ease: 'power2.out', stagger: 0.04, clearProps: 'transform,opacity' });
    },
    { scope, dependencies: [key, ...deps] },
  );
  return scope;
}

// Counts a number up from 0 once per key. Returns the value to render.
export function useCountUp(key, target) {
  const first = !played.has(`count:${key}`) && !reducedMotion();
  const [value, setValue] = useState(first ? 0 : target);
  useGSAP(
    () => {
      if (played.has(`count:${key}`) || reducedMotion()) return setValue(target);
      played.add(`count:${key}`);
      const o = { v: 0 };
      gsap.to(o, { v: target, duration: 0.9, ease: 'power2.out', onUpdate: () => setValue(Math.round(o.v)) });
    },
    { dependencies: [key, target] },
  );
  return value;
}

export { gsap, useGSAP };
