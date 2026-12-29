import React, { useMemo } from 'react';
import { Award } from 'lucide-react';
import { Certificate } from '../../types/portfolio';
import { sortByOrder } from '../../utils/order';
import { sanitizeExternalUrl, sanitizeImageSrc } from '../../utils/url';
import { Reveal } from '../common/Reveal';

interface CertificatesProps {
  certificates: Certificate[];
}

export const Certificates: React.FC<CertificatesProps> = ({ certificates }) => {
  // Sort certificates orderly based on assigned admin number, without displaying the number
  const sortedCertificates = useMemo(() => sortByOrder(certificates), [certificates]);

  return (
    <section id="certificates" className="py-16 sm:py-20 border-b-2 border-[var(--ink)]">
      <div className="max-w-[1080px] mx-auto px-6">
        <Reveal direction="up">
        <div className="flex items-end justify-between gap-4 flex-wrap mb-10">
          <div>
            <p className="flex items-center gap-2.5 text-[0.95rem] font-semibold text-[var(--accent)] mb-2">
              <span className="w-2.5 h-2.5 bg-[var(--signal)]" aria-hidden="true" />
              Credentials
            </p>
            <h2 className="font-display font-extrabold text-4xl sm:text-[2.75rem] leading-none tracking-tight text-[var(--ink)]">
              <span className="hl-sweep">Certificates</span>
            </h2>
          </div>
          <p className="text-[0.95rem] font-semibold text-[var(--ink-faint)] tabular-nums">
            {sortedCertificates.length} {sortedCertificates.length === 1 ? 'certificate' : 'certificates'}
          </p>
        </div>
        </Reveal>

        {sortedCertificates.length === 0 ? (
          <p className="text-[var(--ink-faint)] border-t-2 border-dashed border-[var(--border-strong)] pt-8">
            No certificates added yet.
          </p>
        ) : (
          <ol>
            {sortedCertificates.map((cert, idx) => {
              const link = sanitizeExternalUrl(cert.link);
              const imgSrc = sanitizeImageSrc(cert.image);
              const credId = cert.cred_id || cert.credId;

              return (
                <li
                  key={cert.id}
                  className={`group transition-transform duration-200 hover:translate-x-1 ${
                    idx === 0 ? 'pt-0 pb-6' : 'py-6 border-t-2 border-[var(--border)]'
                  }`}
                >
                  <Reveal direction="up" delay={idx * 90} className="flex gap-4 sm:gap-5 items-start w-full">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={cert.title}
                      loading={imgSrc.startsWith('data:') ? 'eager' : 'lazy'}
                      decoding={imgSrc.startsWith('data:') ? 'sync' : 'async'}
                      className="w-14 h-14 rounded-xl object-cover border-2 border-[var(--ink)] shrink-0"
                    />
                  ) : (
                    <span className="w-12 h-12 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--surface)] group-hover:-rotate-6 transition-all duration-200 flex items-center justify-center shrink-0" aria-hidden="true">
                      <Award size={22} />
                    </span>
                  )}

                  <div className="flex-1 min-w-0">
                    <h3 className="font-display font-bold text-[1.3rem] leading-snug text-[var(--ink)]">{cert.title}</h3>
                    <p className="font-semibold text-[var(--ink-dim)] mt-1">{cert.issuer}</p>
                    <p className="text-[0.92rem] font-medium text-[var(--ink-faint)] tabular-nums mt-0.5">
                      {cert.date}
                      {cert.date && credId ? ', ' : null}
                      {credId ? <span>Credential {credId}</span> : null}
                    </p>
                    {link && (
                      <p className="mt-2">
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[var(--ink)] underline decoration-[var(--signal)] decoration-2 underline-offset-4 hover:text-[var(--accent)] transition-colors"
                        >
                          View certificate
                        </a>
                      </p>
                    )}
                  </div>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
};
