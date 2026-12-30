import React, { useMemo } from 'react';
import { Project } from '../../types/portfolio';
import { sortByOrder } from '../../utils/order';
import { sanitizeExternalUrl, sanitizeImageSrc } from '../../utils/url';
import { Reveal } from '../common/Reveal';

interface ProjectsProps {
  projects: Project[];
}

export const Projects: React.FC<ProjectsProps> = ({ projects }) => {
  const sortedProjects = useMemo(() => sortByOrder(projects), [projects]);

  return (
    <section id="projects" className="py-16 sm:py-20 border-b-2 border-[var(--ink)]">
      <div className="max-w-[1080px] mx-auto px-6">
        <Reveal direction="up">
        <div className="flex items-end justify-between gap-4 flex-wrap mb-12">
          <div>
            <p className="flex items-center gap-2.5 text-[0.95rem] font-semibold text-[var(--accent)] mb-2">
              <span className="w-2.5 h-2.5 bg-[var(--signal)]" aria-hidden="true" />
              Selected work
            </p>
            <h2 className="font-display font-extrabold text-4xl sm:text-[2.75rem] leading-none tracking-tight text-[var(--ink)]">
              <span className="hl-sweep">Projects</span>
            </h2>
          </div>
          <p className="text-[0.95rem] font-semibold text-[var(--ink-faint)] tabular-nums">
            {sortedProjects.length} {sortedProjects.length === 1 ? 'project' : 'projects'}
          </p>
        </div>
        </Reveal>

        {sortedProjects.length === 0 ? (
          <p className="text-[var(--ink-faint)] border-t-2 border-dashed border-[var(--border-strong)] pt-8">
            No projects showcased yet.
          </p>
        ) : (
          <div>
            {sortedProjects.map((p, idx) => {
              const imgSrc = sanitizeImageSrc(p.image);
              const demoHref = sanitizeExternalUrl(p.link);
              const repoHref = sanitizeExternalUrl(p.repo);
              const flip = idx % 2 === 1;

              return (
                <Reveal key={p.id} direction={flip ? 'right' : 'left'}>
                <article
                  className={`project-row group grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center border-[var(--border)] ${
                    idx === 0 ? 'pt-0 pb-10' : 'py-10 border-t-2'
                  }`}
                >
                  <div className={`flex gap-5 sm:gap-7 lg:col-span-7 ${flip ? 'lg:order-2' : ''}`}>
                    <span
                      aria-hidden="true"
                      className="project-index font-display font-extrabold text-5xl sm:text-6xl leading-none tabular-nums shrink-0"
                      style={{ color: 'transparent', WebkitTextStroke: '2px var(--accent)' }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <h3 className="project-title font-display font-bold text-[1.65rem] sm:text-3xl leading-tight text-[var(--ink)] w-fit">
                        {p.title}
                      </h3>
                      {p.description && (
                        <p className="text-[1.02rem] text-[var(--ink-dim)] leading-relaxed mt-3 max-w-[58ch]">
                          {p.description}
                        </p>
                      )}
                      {p.tech && p.tech.length > 0 && (
                        <p className="text-[0.95rem] font-semibold text-[var(--accent)] mt-4">{p.tech.join(', ')}</p>
                      )}
                      {(demoHref || repoHref) && (
                        <div className="flex flex-wrap gap-x-7 gap-y-2 mt-5">
                          {demoHref && (
                            <a
                              href={demoHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[var(--ink)] underline decoration-[var(--signal)] decoration-2 underline-offset-4 hover:text-[var(--accent)] transition-colors"
                            >
                              Open live project
                            </a>
                          )}
                          {repoHref && (
                            <a
                              href={repoHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[var(--ink)] underline decoration-[var(--signal)] decoration-2 underline-offset-4 hover:text-[var(--accent)] transition-colors"
                            >
                              View the code
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {imgSrc ? (
                    <div className={`relative lg:col-span-5 ${flip ? 'lg:order-1' : ''}`}>
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 translate-x-3 translate-y-3 rounded-2xl border-2 border-[var(--accent)]"
                      />
                      <img
                        src={imgSrc}
                        alt={p.title}
                        loading={imgSrc.startsWith('data:') ? 'eager' : 'lazy'}
                        decoding={imgSrc.startsWith('data:') ? 'sync' : 'async'}
                        className="relative w-full aspect-[16/10] object-cover rounded-2xl border-2 border-[var(--ink)] grayscale-[35%] transition-all duration-300 group-hover:scale-[1.02] group-hover:grayscale-0"
                      />
                    </div>
                  ) : (
                    <div className={`relative hidden lg:block lg:col-span-5 ${flip ? 'lg:order-1' : ''}`} aria-hidden="true">
                      <span
                        className="absolute inset-0 translate-x-3 translate-y-3 rounded-2xl border-2 border-[var(--accent)]"
                      />
                      <div className="relative graph-paper aspect-[16/10] w-full rounded-2xl border-2 border-[var(--border-strong)]" />
                    </div>
                  )}
                </article>
                </Reveal>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
