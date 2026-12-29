import React, { useMemo } from 'react';
import { sanitizeSectionOrder } from '../../utils/order';

interface HeaderProps {
  onOpenAdmin?: () => void;
  brandName?: string;
  isBlinkOn?: boolean;
  sectionOrder?: string[];
}

const SECTION_NAV: Record<string, { label: string; href: string }> = {
  about: { label: 'About', href: '#about' },
  projects: { label: 'Projects', href: '#projects' },
  experience: { label: 'Experience', href: '#experience' },
  certificates: { label: 'Certificates', href: '#certificates' },
  contact: { label: 'Contact', href: '#contact' }
};

export const Header: React.FC<HeaderProps> = ({ brandName = 'Moghith B K', sectionOrder }) => {
  const activeOrder = useMemo(() => sanitizeSectionOrder(sectionOrder), [sectionOrder]);

  return (
    <header className="header-enter sticky top-0 z-50 bg-[var(--bg)]/90 backdrop-blur-md border-b-2 border-[var(--ink)]">
      <div className="max-w-[1080px] mx-auto px-6 h-[68px] flex items-center justify-between">
        <a
          href="#top"
          className="font-display font-extrabold text-[1.35rem] leading-none text-[var(--ink)] tracking-tight hover:text-[var(--accent)] transition-colors"
        >
          {brandName}
        </a>

        <nav className="flex items-center gap-6" aria-label="Page sections">
          <div className="hidden md:flex items-center gap-7 text-[0.95rem] font-semibold text-[var(--ink-dim)]">
            {activeOrder.map((key) => {
              const navItem = SECTION_NAV[key];
              if (!navItem) return null;
              return (
                <a
                  key={key}
                  href={navItem.href}
                  className="hover:text-[var(--ink)] underline-offset-4 hover:underline hover:decoration-[var(--signal)] hover:decoration-2 transition-colors"
                >
                  {navItem.label}
                </a>
              );
            })}
          </div>

          <a
            href="#contact"
            className="text-sm font-semibold text-[var(--surface)] bg-[var(--accent)] px-4 py-2 rounded-lg hover:bg-[var(--accent-deep)] transition-colors"
          >
            Get in touch
          </a>
        </nav>
      </div>
    </header>
  );
};
