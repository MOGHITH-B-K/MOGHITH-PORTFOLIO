import React, { useEffect, useRef, useState } from 'react';

export type RevealDirection = 'left' | 'right' | 'up' | 'down' | 'scale';

interface RevealProps {
  direction?: RevealDirection;
  /** Stagger delay in milliseconds. */
  delay?: number;
  className?: string;
  children: React.ReactNode;
}

/**
 * One-shot scroll reveal: slides/fades content in the first time it enters
 * the viewport. Each section picks a different direction so motion encodes
 * the layout (e.g. alternating project rows slide from their image side).
 * Disabled entirely under prefers-reduced-motion via index.css.
 */
export const Reveal: React.FC<RevealProps> = ({ direction = 'up', delay = 0, className = '', children }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-direction={direction}
      className={`reveal ${visible ? 'is-visible' : ''} ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
};
