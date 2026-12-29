import React from 'react';
import { Reveal } from '../common/Reveal';

interface FooterProps {
  name: string;
  isConnected: boolean;
  onOpenAdmin?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ name, isConnected }) => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[var(--ink)] text-[var(--surface)]">
      <div className="stripe-band" aria-hidden="true" />
      <Reveal direction="scale">
      <div className="max-w-[1080px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <p className="font-display font-bold text-lg">
          {name || 'Moghith B K'}
          <span className="block sm:inline font-body font-normal text-sm text-[var(--surface)]/70 sm:ml-4">
            © {currentYear}. All rights reserved.
          </span>
        </p>

        <p className="flex items-center gap-2.5 text-sm font-medium text-[var(--surface)]/80">
          <span
            className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-emerald-400' : 'bg-amber-400'}`}
            aria-hidden="true"
          />
          {isConnected ? 'Content synced from Supabase' : 'Showing saved content'}
        </p>
      </div>
      </Reveal>
    </footer>
  );
};
