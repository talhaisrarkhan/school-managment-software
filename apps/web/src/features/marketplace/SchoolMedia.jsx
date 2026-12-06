'use client';

import { useState } from 'react';
import { initials } from '@/lib/format';

/** Pictures come from schools' own websites: only https addresses are rendered. */
export function httpsUrl(url) {
  return typeof url === 'string' && /^https:\/\/[^\s"'<>`\\]+$/.test(url) ? url : null;
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function schoolColor(school) {
  return /^#[0-9a-f]{6}$/i.test(school.logo_color || '') ? school.logo_color : '#0f5257';
}

/** A picture hosted by the school. Renders nothing if the address is unsafe or the picture fails to load. */
export function SchoolPhoto({ src, alt, className }) {
  const [failed, setFailed] = useState(false);
  const url = httpsUrl(src);
  if (!url || failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote pictures on the schools' own servers, no optimiser proxy
    <img src={url} alt={alt} className={className} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  );
}

/** The school's logo on a white tile, or its initials on its colour when there is no logo. */
export function SchoolCrest({ school, className = 'school-crest' }) {
  const [failed, setFailed] = useState(false);
  const logo = httpsUrl(school.logo_url);
  if (logo && !failed) {
    return (
      <div className={`${className} has-logo`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt={`${school.name} logo`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      </div>
    );
  }
  return (
    <div className={className} style={{ background: schoolColor(school) }}>
      {school.short_name || initials(school.name)}
    </div>
  );
}
