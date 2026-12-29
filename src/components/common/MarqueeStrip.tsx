import React from 'react';

interface MarqueeStripProps {
  items: string[];
}

/**
 * Graphic skills ticker between the hero and the content sections.
 * The list is duplicated once so the -50% translate loops seamlessly.
 * Pauses on hover and is static under prefers-reduced-motion.
 */
export const MarqueeStrip: React.FC<MarqueeStripProps> = ({ items }) => {
  const visible = (items || []).filter((item) => item && item.trim().length > 0);
  if (visible.length === 0) return null;

  const row = (ariaHidden: boolean) => (
    <div className="flex items-center shrink-0" aria-hidden={ariaHidden || undefined}>
      {visible.map((item, idx) => (
        <span key={`${item}-${idx}`} className="flex items-center shrink-0">
          <span className="font-display font-bold text-sm tracking-wide whitespace-nowrap">{item}</span>
          <span className="mx-6 text-[var(--signal)] text-[0.6rem]" aria-hidden="true">
            ◆
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div className="marquee bg-[var(--ink)] text-[var(--surface)] border-b-2 border-[var(--ink)] overflow-hidden py-3" aria-label={`Skills: ${visible.join(', ')}`}>
      <div className="marquee-track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
};
