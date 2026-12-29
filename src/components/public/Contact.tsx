import React from 'react';
import { Mail, Phone, MapPin } from 'lucide-react';
import { Contact as ContactType } from '../../types/portfolio';
import { sanitizeExternalUrl } from '../../utils/url';
import { Reveal } from '../common/Reveal';

interface ContactProps {
  contact: ContactType;
}

export const Contact: React.FC<ContactProps> = ({ contact }) => {
  return (
    <section id="contact" className="relative overflow-hidden py-16 sm:py-24">
      <span
        aria-hidden="true"
        className="absolute -bottom-8 right-0 font-display font-extrabold text-[8rem] sm:text-[13rem] leading-none text-transparent pointer-events-none select-none"
        style={{ WebkitTextStroke: '1.5px rgba(30,91,74,0.13)' }}
      >
        Hello
      </span>
      <div className="relative max-w-[1080px] mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20 items-start">
          <Reveal direction="left">
          <div>
            <p className="flex items-center gap-2.5 text-[0.95rem] font-semibold text-[var(--accent)] mb-3">
              <span className="w-2.5 h-2.5 bg-[var(--signal)]" aria-hidden="true" />
              Get in touch
            </p>
            <h2 className="font-display font-extrabold text-4xl sm:text-5xl leading-[1.05] tracking-tight text-[var(--ink)]">
              <span className="hl-sweep">Let's build something worth building.</span>
            </h2>
            <p className="text-[var(--ink-dim)] mt-5 text-lg leading-relaxed max-w-[44ch]">
              {contact.sub ||
                'Have a project in mind, a question, or just want to say hello? My inbox is always open.'}
            </p>

            {contact.socials && contact.socials.length > 0 && (
              <div className="flex flex-wrap gap-x-7 gap-y-3 mt-9">
                {contact.socials.map((s, idx) => {
                  const href = sanitizeExternalUrl(s.url);
                  if (!href) return null;
                  return (
                    <a
                      key={idx}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--ink)] underline decoration-[var(--signal)] decoration-2 underline-offset-4 hover:text-[var(--accent)] transition-colors"
                    >
                      {s.label}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
          </Reveal>

          <div>
            {contact.email && (
              <Reveal direction="right">
              <div className="group border-t-2 border-[var(--ink)] py-6">
                <p className="flex items-center gap-2 text-[0.95rem] font-semibold text-[var(--accent)]">
                  <Mail size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-y-0.5" />
                  Email
                </p>
                <a
                  href={`mailto:${contact.email}`}
                  className="font-display font-bold text-[1.45rem] sm:text-[1.7rem] leading-snug text-[var(--ink)] break-all underline decoration-[var(--signal)] decoration-[3px] underline-offset-8 hover:text-[var(--accent)] transition-colors"
                >
                  {contact.email}
                </a>
              </div>
              </Reveal>
            )}

            {contact.phone && (
              <Reveal direction="right" delay={110}>
              <div className="group border-t-2 border-[var(--border)] py-6">
                <p className="flex items-center gap-2 text-[0.95rem] font-semibold text-[var(--accent)]">
                  <Phone size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-y-0.5" />
                  Phone
                </p>
                <a
                  href={`tel:${contact.phone}`}
                  className="font-display font-bold text-[1.45rem] sm:text-[1.7rem] leading-snug text-[var(--ink)] tabular-nums hover:text-[var(--accent)] transition-colors"
                >
                  {contact.phone}
                </a>
              </div>
              </Reveal>
            )}

            {contact.location && (
              <Reveal direction="right" delay={220}>
              <div className="group border-t-2 border-b-2 border-[var(--border)] py-6">
                <p className="flex items-center gap-2 text-[0.95rem] font-semibold text-[var(--accent)]">
                  <MapPin size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-y-0.5" />
                  Location
                </p>
                <p className="font-display font-bold text-[1.45rem] sm:text-[1.7rem] leading-snug text-[var(--ink)]">
                  {contact.location}
                </p>
              </div>
              </Reveal>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
