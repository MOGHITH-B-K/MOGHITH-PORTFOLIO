import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Experience, Education } from '../../types/portfolio';
import { sortByOrder } from '../../utils/order';
import { Reveal } from '../common/Reveal';

interface ExperienceEducationProps {
  experience: Experience[];
  education: Education[];
}

export const ExperienceEducation: React.FC<ExperienceEducationProps> = ({ experience, education }) => {
  const sortedExperience = useMemo(() => sortByOrder(experience), [experience]);
  const sortedEducation = useMemo(() => sortByOrder(education), [education]);

  // Timeline accent line draws downward the first time the list appears.
  const timelineRef = useRef<HTMLOListElement | null>(null);
  const [lineDrawn, setLineDrawn] = useState(false);
  useEffect(() => {
    const el = timelineRef.current;
    if (!el || !('IntersectionObserver' in window)) {
      setLineDrawn(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setLineDrawn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="experience" className="py-16 sm:py-20 border-b-2 border-[var(--ink)]">
      <div className="max-w-[1080px] mx-auto px-6">
        <Reveal direction="up">
        <div className="flex items-end justify-between gap-4 flex-wrap mb-12">
          <div>
            <p className="flex items-center gap-2.5 text-[0.95rem] font-semibold text-[var(--accent)] mb-2">
              <span className="w-2.5 h-2.5 bg-[var(--signal)]" aria-hidden="true" />
              Career and studies
            </p>
            <h2 className="font-display font-extrabold text-4xl sm:text-[2.75rem] leading-none tracking-tight text-[var(--ink)]">
              <span className="hl-sweep">Experience and education</span>
            </h2>
          </div>
          <p className="text-[0.95rem] font-semibold text-[var(--ink-faint)] tabular-nums">
            {sortedExperience.length} {sortedExperience.length === 1 ? 'role' : 'roles'}, {sortedEducation.length}{' '}
            {sortedEducation.length === 1 ? 'qualification' : 'qualifications'}
          </p>
        </div>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-14 lg:gap-20 items-start">
          {/* Work timeline: the line is the chronology, so it stays */}
          <div>
            <h3 className="font-display font-bold text-[1.35rem] text-[var(--ink)] mb-8">Work history</h3>

            {sortedExperience.length === 0 ? (
              <p className="text-[var(--ink-faint)] border-t-2 border-dashed border-[var(--border-strong)] pt-6">
                No experience entries added yet.
              </p>
            ) : (
              <ol ref={timelineRef} className="relative border-l-2 border-[var(--border-strong)] ml-1.5 space-y-11">
                <span
                  aria-hidden="true"
                  className="timeline-draw-line absolute top-0 bottom-0 -left-[2px] w-[2px] bg-[var(--accent)] origin-top transition-transform duration-[1400ms] ease-out"
                  style={{ transform: lineDrawn ? 'scaleY(1)' : 'scaleY(0)' }}
                />
                {sortedExperience.map((exp, idx) => (
                  <li key={exp.id} className="relative pl-9">
                    <Reveal direction="right" delay={idx * 110}>
                    <span
                      className="animate-pulse-dot absolute -left-[9px] top-2 w-4 h-4 rounded-full bg-[var(--bg)] border-[3px] border-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <p className="text-[0.95rem] font-semibold text-[var(--signal)] tabular-nums">{exp.period}</p>
                    <div className="flex items-baseline gap-x-3 gap-y-1 flex-wrap mt-1.5">
                      <h4 className="font-display font-bold text-[1.4rem] leading-tight text-[var(--ink)]">{exp.role}</h4>
                      {exp.org && <span className="text-[1.05rem] font-semibold text-[var(--ink-dim)]">at {exp.org}</span>}
                      {exp.type && (
                        <span className="text-[0.82rem] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent-deep)]">
                          {exp.type}
                        </span>
                      )}
                    </div>
                    {exp.location && (
                      <p className="flex items-center gap-1.5 text-sm font-medium text-[var(--ink-faint)] mt-1.5">
                        <MapPin size={14} aria-hidden="true" />
                        {exp.location}
                      </p>
                    )}
                    {exp.description && (
                      <p className="text-[1rem] text-[var(--ink-dim)] leading-relaxed mt-2.5 max-w-[62ch]">
                        {exp.description}
                      </p>
                    )}
                    </Reveal>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Education as plain entries, not cards */}
          <div>
            <h3 className="font-display font-bold text-[1.35rem] text-[var(--ink)] mb-8">Education</h3>

            {sortedEducation.length === 0 ? (
              <p className="text-[var(--ink-faint)] border-t-2 border-dashed border-[var(--border-strong)] pt-6">
                No education entries added yet.
              </p>
            ) : (
              <div>
                {sortedEducation.map((edu, idx) => (
                  <Reveal key={edu.id} direction="up" delay={idx * 110}>
                  <div className={idx === 0 ? 'pt-0 pb-7' : 'border-t-2 border-[var(--border)] py-7'}>
                    <h4 className="font-display font-bold text-[1.3rem] leading-snug text-[var(--ink)]">{edu.degree}</h4>
                    {edu.institution && (
                      <p className="font-semibold text-[var(--accent)] mt-1.5">{edu.institution}</p>
                    )}
                    {(edu.period || edu.grade) && (
                      <p className="text-[0.95rem] font-medium text-[var(--ink-faint)] tabular-nums mt-1.5">
                        {edu.period}
                        {edu.period && edu.grade ? ', ' : ''}
                        {edu.grade && <span className="font-semibold text-[var(--ink-dim)]">{edu.grade}</span>}
                      </p>
                    )}
                    {edu.description && (
                      <p className="text-[1rem] text-[var(--ink-dim)] leading-relaxed mt-3 max-w-[56ch]">
                        {edu.description}
                      </p>
                    )}
                  </div>
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
