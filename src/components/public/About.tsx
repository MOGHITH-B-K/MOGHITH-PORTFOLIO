import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Profile } from '../../types/portfolio';
import { Reveal } from '../common/Reveal';

interface AboutProps {
  profile: Profile;
}

export const About: React.FC<AboutProps> = ({ profile }) => {
  const bioParagraphs = (profile.bio || '')
    .replace(/\\n/g, '\n')
    .split('\n')
    .filter((p) => p.trim().length > 0);

  const skills = Array.isArray(profile.skills) ? profile.skills : [];

  const sectionRef = useRef<HTMLElement | null>(null);
  const [skillsVisible, setSkillsVisible] = useState(false);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !('IntersectionObserver' in window)) {
      setSkillsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setSkillsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} id="about" className="py-16 sm:py-20 border-b-2 border-[var(--ink)]">
      <div className="max-w-[1080px] mx-auto px-6">
        <Reveal direction="up">
        <div className="flex items-end justify-between gap-4 flex-wrap mb-10">
          <div>
            <p className="flex items-center gap-2.5 text-[0.95rem] font-semibold text-[var(--accent)] mb-2">
              <span className="w-2.5 h-2.5 bg-[var(--signal)]" aria-hidden="true" />
              Background
            </p>
            <h2 className="font-display font-extrabold text-4xl sm:text-[2.75rem] leading-none tracking-tight text-[var(--ink)]">
              <span className="hl-sweep">About me</span>
            </h2>
          </div>
          {profile.location && (
            <p className="flex items-center gap-1.5 text-[0.95rem] font-semibold text-[var(--ink-dim)]">
              <MapPin size={16} className="text-[var(--accent)]" aria-hidden="true" />
              {profile.location}
            </p>
          )}
        </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-16 items-start">
          <Reveal direction="left">
          <div className="space-y-5 text-[1.06rem] text-[var(--ink-dim)] leading-[1.8] max-w-[62ch]">
            {bioParagraphs.length > 0 ? (
              bioParagraphs.map((p, idx) =>
                idx === 0 ? (
                  <p key={idx} className="text-[1.18rem] text-[var(--ink)] leading-[1.7] border-l-[3px] border-[var(--signal)] pl-4">
                    {p}
                  </p>
                ) : (
                  <p key={idx}>{p}</p>
                )
              )
            ) : (
              <p>I'm a developer who enjoys turning problems into simple, elegant solutions.</p>
            )}
          </div>
          </Reveal>

          <Reveal direction="right" delay={140}>
          <div className="graph-paper border-2 border-[var(--ink)] rounded-2xl p-6 pt-5">
            <h3 className="font-display font-bold text-xl text-[var(--ink)] mb-3 flex items-center gap-2.5">
              <span className="rotate-slow inline-block text-[var(--signal)]" aria-hidden="true">
                ✦
              </span>
              Skills and tools
            </h3>
            {skills.length > 0 ? (
              <p className="font-display font-semibold text-[1.3rem] leading-[1.45] text-[var(--accent-deep)]">
                {skills.map((skill, idx) => (
                  <span
                    key={`${skill}-${idx}`}
                    className={`skill-word ${skillsVisible ? 'is-visible' : ''}`}
                    style={{ transitionDelay: `${idx * 70}ms` }}
                  >
                    {skill}
                    {idx < skills.length - 1 ? ', ' : ''}
                  </span>
                ))}
              </p>
            ) : (
              <p className="text-[var(--ink-faint)]">Skills are being updated.</p>
            )}
          </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
};
