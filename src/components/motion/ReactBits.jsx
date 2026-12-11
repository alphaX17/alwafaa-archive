import { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useCardStagger(scopeRef, selector, dependencies = []) {
  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const nodes = scopeRef.current?.querySelectorAll(selector);
      if (!nodes || nodes.length === 0) return;

      gsap.fromTo(
        nodes,
        { opacity: 0, y: 18, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.45,
          stagger: nodes.length > 10 ? { amount: 0.35, from: 'start' } : 0.05,
          ease: 'power3.out',
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        }
      );
    },
    { scope: scopeRef, dependencies }
  );
}

export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(217, 119, 6, 0.14)',
  darkSpotlightColor = 'rgba(251, 191, 36, 0.15)',
  radius = 340,
}) {
  const containerRef = useRef(null);
  const [pos, setPos] = useState({ x: -999, y: -999 });
  const [opacity, setOpacity] = useState(0);

  function handleMouseMove(e) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px rounded-[inherit] transition-opacity duration-300 z-10 dark:hidden"
        style={{
          opacity,
          background: `radial-gradient(${radius}px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 75%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-px rounded-[inherit] transition-opacity duration-300 z-10 hidden dark:block"
        style={{
          opacity,
          background: `radial-gradient(${radius}px circle at ${pos.x}px ${pos.y}px, ${darkSpotlightColor}, transparent 75%)`,
        }}
      />
      {children}
    </div>
  );
}

export function BlurTextReveal({
  text,
  className = '',
  delay = 0,
  stagger = 0.055,
  y = 14,
}) {
  const scopeRef = useRef(null);
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const wordNodes = scopeRef.current?.querySelectorAll('.rb-blur-word');
      if (!wordNodes || wordNodes.length === 0) return;

      gsap.fromTo(
        wordNodes,
        { opacity: 0, y, filter: 'blur(8px)' },
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.65,
          delay,
          stagger,
          ease: 'power3.out',
          clearProps: 'filter,transform,opacity',
        }
      );
    },
    { scope: scopeRef, dependencies: [text] }
  );

  return (
    <span ref={scopeRef} className={className}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="rb-blur-word inline-block">
          {word}
          {idx < words.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </span>
  );
}

export function MagneticButton({ children, className = '', strength = 0.22 }) {
  const wrapperRef = useRef(null);

  function handleMouseMove(e) {
    if (prefersReducedMotion()) return;
    if (typeof window !== 'undefined' && !window.matchMedia('(pointer: fine)').matches) return;
    const el = wrapperRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    const clampedX = Math.max(-7, Math.min(7, dx));
    const clampedY = Math.max(-6, Math.min(6, dy));
    gsap.to(el, { x: clampedX, y: clampedY, duration: 0.3, ease: 'power2.out' });
  }

  function handleMouseLeave() {
    const el = wrapperRef.current;
    if (!el) return;
    gsap.to(el, { x: 0, y: 0, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
  }

  return (
    <div
      ref={wrapperRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`inline-block will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}
