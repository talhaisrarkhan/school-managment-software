'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Crimson Noir blur-in reveals: every `.cn-reveal` inside the page gets `.is-in` when it scrolls into view.
 * Children of `[data-stagger]` become reveals with a staggered delay. Pass `deps` to re-scan after data loads.
 */
export function useCnReveal(deps = []) {
  useEffect(() => {
    document.querySelectorAll('[data-stagger]').forEach((parent) => {
      const step = Number(parent.getAttribute('data-stagger')) || 80;
      [...parent.children].forEach((child, i) => {
        child.classList.add('cn-reveal');
        child.style.setProperty('--d', `${i * step}ms`);
      });
    });
    const els = [...document.querySelectorAll('.cn-reveal:not(.is-in)')];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return undefined;
    }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

const SPOT = '[data-spotlight], .stat, .tile, .school-card, .sp-card, .mkt-shot, .signup-steps li, .login-features li';

/** Cursor spotlight: one delegated listener feeds --mx/--my to whichever card the pointer is over. */
export function useCnSpotlight() {
  useEffect(() => {
    if (window.matchMedia('(hover: none)').matches) return undefined;
    let raf = 0;
    const move = (e) => {
      const el = e.target instanceof Element ? e.target.closest(SPOT) : null;
      if (!el) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    };
    document.addEventListener('pointermove', move, { passive: true });
    return () => { document.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
}

/** Word-by-word scroll highlight: words light up from ghost grey to white as the block scrolls through view. */
export function ScrollWords({ text, as: Tag = 'p', className = '', blur = false }) {
  const ref = useRef(null);
  const words = text.split(/\s+/).filter(Boolean);
  useEffect(() => {
    const block = ref.current;
    if (!block) return undefined;
    const spans = block.querySelectorAll('.cn-word');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { spans.forEach((s) => s.classList.add('is-lit')); return undefined; }
    let raf = 0;
    const tick = () => {
      const r = block.getBoundingClientRect(); const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.45)));
      const lit = Math.round(p * spans.length);
      spans.forEach((s, i) => s.classList.toggle('is-lit', i < lit));
    };
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
    window.addEventListener('scroll', onScroll, { passive: true }); tick();
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [text]);
  return (
    <Tag ref={ref} className={`cn-words${blur ? ' cn-words--blur' : ''} ${className}`} aria-label={text}>
      {words.map((w, i) => <span key={i} aria-hidden="true"><span className="cn-word">{w}</span>{i < words.length - 1 ? ' ' : ''}</span>)}
    </Tag>
  );
}

/** Typing-caret eyebrow `{ TEXT _ }`: types itself out once it scrolls into view. */
export function TypeEyebrow({ text, className = '' }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(text);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return undefined;
    setShown('');
    let timer = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      let i = 0;
      const step = () => { i += 1; setShown(text.slice(0, i)); if (i < text.length) timer = setTimeout(step, 45); };
      step();
    });
    io.observe(el);
    return () => { io.disconnect(); clearTimeout(timer); };
  }, [text]);
  return <span ref={ref} className={`cn-eyebrow ${className}`} aria-label={text}><span aria-hidden="true">{shown}<span className="cn-caret" /></span></span>;
}
