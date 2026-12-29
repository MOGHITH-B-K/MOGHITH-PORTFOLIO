import React, { useState, useEffect, useRef } from 'react';
import { FileText } from 'lucide-react';
import { Profile, Experience, Project, Certificate, SocialLink } from '../../types/portfolio';
import { sanitizeExternalUrl, sanitizeImageSrc } from '../../utils/url';

interface HeroProps {
  profile: Profile;
  experience: Experience[];
  projects: Project[];
  certificates: Certificate[];
  socials: SocialLink[];
}

export const Hero: React.FC<HeroProps> = ({ profile, experience, projects, certificates, socials }) => {
  const [typedRole, setTypedRole] = useState(profile.role);
  const effects = profile.effects || { typewriter: true, slides: true, blink: true };

  // Typewriter effect
  useEffect(() => {
    if (!effects.typewriter || !profile.role) {
      setTypedRole(profile.role);
      return;
    }

    let currentIdx = 0;
    let isDeleting = false;
    let timeoutId: ReturnType<typeof setTimeout>;

    const fullText = profile.role;

    const tick = () => {
      if (!isDeleting) {
        currentIdx++;
        setTypedRole(fullText.slice(0, currentIdx));
        if (currentIdx >= fullText.length) {
          isDeleting = true;
          timeoutId = setTimeout(tick, 2400); // pause at end
          return;
        }
        timeoutId = setTimeout(tick, 90);
      } else {
        currentIdx--;
        setTypedRole(fullText.slice(0, currentIdx));
        if (currentIdx <= 0) {
          isDeleting = false;
          timeoutId = setTimeout(tick, 600); // pause before re-typing
          return;
        }
        timeoutId = setTimeout(tick, 45);
      }
    };

    timeoutId = setTimeout(tick, 300);
    return () => clearTimeout(timeoutId);
  }, [profile.role, effects.typewriter]);

  const photoSrc = sanitizeImageSrc(profile.photo);
  const resumeHref = sanitizeExternalUrl(profile.resume);

  const initials = (profile.name || 'M B')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();

  // Count-up stats: numbers animate from 0 the first time they scroll into view.
  const statsRef = useRef<HTMLDListElement | null>(null);
  const [displayCounts, setDisplayCounts] = useState({ roles: 0, projects: 0, certificates: 0 });
  useEffect(() => {
    const targets = { roles: experience.length, projects: projects.length, certificates: certificates.length };
    const el = statsRef.current;
    if (!el || !('IntersectionObserver' in window)) {
      setDisplayCounts(targets);
      return;
    }
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        if (reduceMotion) {
          setDisplayCounts(targets);
          return;
        }
        const duration = 900;
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setDisplayCounts({
            roles: Math.round(targets.roles * eased),
            projects: Math.round(targets.projects * eased),
            certificates: Math.round(targets.certificates * eased)
          });
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [experience.length, projects.length, certificates.length]);

  // Gentle real-time parallax: the photo card stack leans toward the cursor.
  const stackRef = useRef<HTMLDivElement | null>(null);
  const handleParallax = (e: React.MouseEvent<HTMLDivElement>) => {
    const stack = stackRef.current;
    if (!stack || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    stack.style.transform = `translate3d(${(x * 12).toFixed(1)}px, ${(y * 10).toFixed(1)}px, 0)`;
  };
  const resetParallax = () => {
    if (stackRef.current) stackRef.current.style.transform = '';
  };

  return (
    <div className="graph-paper border-b-2 border-[var(--ink)]">
      <div className="max-w-[1080px] mx-auto px-6 pt-14 pb-16 sm:pt-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.95fr] gap-12 lg:gap-16 items-start">
          {/* Left text column */}
          <div className="animate-fade-up pt-2">
            <p className="flex items-center gap-2.5 text-[0.95rem] font-semibold text-[var(--accent)] mb-6">
              <span
                className={`w-2.5 h-2.5 rounded-full bg-[var(--accent)] ${effects.blink ? 'animate-pulse-dot' : ''}`}
                aria-hidden="true"
              />
              Available for hire
            </p>

            <h1 className="font-display font-extrabold text-5xl sm:text-6xl lg:text-[4.4rem] tracking-tight leading-[0.98] text-[var(--ink)]">
              {profile.name}
            </h1>

            <div
              className={`text-lg sm:text-xl font-semibold text-[var(--accent)] mt-4 min-h-[1.6em] ${
                effects.typewriter ? 'typing-cursor' : ''
              }`}
            >
              {typedRole}
            </div>

            <p className="text-lg text-[var(--ink-dim)] max-w-[46ch] leading-relaxed mt-3">
              {profile.tagline || 'I build clean, reliable web experiences — from idea to deployment.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-9">
              <a
                href="#contact"
                className="inline-flex items-center px-6 py-3 rounded-lg text-[0.98rem] font-semibold text-[var(--surface)] bg-[var(--accent)] hover:bg-[var(--accent-deep)] transition-colors"
              >
                Get in touch
              </a>
              {resumeHref && (
                <a
                  href={resumeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-[0.98rem] font-semibold text-[var(--ink)] border-2 border-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--surface)] transition-colors"
                >
                  <FileText size={16} aria-hidden="true" />
                  Download CV
                </a>
              )}
            </div>

            {/* Counts as plain facts, no boxed banner */}
            <dl ref={statsRef} className="flex flex-wrap gap-x-12 gap-y-5 mt-12">
              <div className="flex flex-col">
                <dt className="order-2 text-[0.92rem] font-semibold text-[var(--ink-dim)]">Roles held</dt>
                <dd className="order-1 font-display font-extrabold text-4xl leading-none text-[var(--accent)] tabular-nums">
                  {displayCounts.roles}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="order-2 text-[0.92rem] font-semibold text-[var(--ink-dim)]">Projects</dt>
                <dd className="order-1 font-display font-extrabold text-4xl leading-none text-[var(--accent)] tabular-nums">
                  {displayCounts.projects}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="order-2 text-[0.92rem] font-semibold text-[var(--ink-dim)]">Certificates</dt>
                <dd className="order-1 font-display font-extrabold text-4xl leading-none text-[var(--accent)] tabular-nums">
                  {displayCounts.certificates}
                </dd>
              </div>
            </dl>

            {socials.length > 0 && (
              <div className="flex flex-wrap gap-x-6 gap-y-2 mt-9">
                {socials.map((s, idx) => {
                  const href = sanitizeExternalUrl(s.url);
                  if (!href) return null;
                  return (
                    <a
                      key={idx}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.98rem] font-semibold text-[var(--ink)] underline decoration-[var(--signal)] decoration-2 underline-offset-4 hover:text-[var(--accent)] transition-colors"
                    >
                      {s.label}
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right column: profile photo card */}
          <div className="animate-fade-up" onMouseMove={handleParallax} onMouseLeave={resetParallax}>
            <div ref={stackRef} className="transition-transform duration-300 ease-out will-change-transform">
              {/* Profile photo card: uploaded photo, or initials until one is added in admin */}
              <figure className="border-2 border-[var(--ink)] rounded-2xl overflow-hidden bg-[var(--surface)]">
                {photoSrc ? (
                  <img
                    src={photoSrc}
                    alt={`Portrait of ${profile.name}`}
                    decoding="async"
                    fetchPriority="high"
                    className="w-full h-80 sm:h-96 object-cover object-top"
                  />
                ) : (
                  <div className="h-80 sm:h-96 bg-[var(--accent)] flex flex-col items-center justify-center gap-2">
                    <span className="font-display font-extrabold text-6xl text-[var(--surface)] tracking-tight" aria-hidden="true">
                      {initials}
                    </span>
                    <span className="text-xs font-semibold text-[var(--surface)]/75">
                      Profile photo — add yours from the admin console
                    </span>
                  </div>
                )}
                <figcaption className="flex items-center justify-between gap-4 px-4 py-2.5 border-t-2 border-[var(--ink)]">
                  <span className="font-display font-bold text-[var(--ink)]">{profile.name}</span>
                  {profile.location && <span className="text-sm font-medium text-[var(--ink-faint)]">{profile.location}</span>}
                </figcaption>
              </figure>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
