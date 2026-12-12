// Standalone illustrations share the same scale on the mode cards and brief.
export function trialArt(boss) {
  const subject = boss ? `
    <path d="M75 41h30v50H75l-8-12V53zM185 41h-30v50h30l8-12V53z" fill="#341a38"/>
    <path d="M84 35l21 8 10-17h30l10 17 21-8-5 52-24 18h-34L89 87z" fill="#17172d"/>
    <path d="M98 58l23 7v9h-16zM162 58l-23 7v9h16z" fill="currentColor"/>
    <path d="M116 88h28M130 42v10M53 66H27m180 0h26"/>` : `
    <rect x="58" y="21" width="144" height="88" rx="8" fill="#0c1e35"/>
    <rect x="68" y="31" width="124" height="57" rx="3" fill="#0e1020" stroke="#326084"/>
    <path d="M70 60h19l9-10 13 13 14-24 13 41 11-27 9 7h32" stroke="#6fffdc"/>
    <path d="M75 98h20m55 0h6m8 0h6m8 0h6M58 67H29m173 0h29"/>`;
  return `<svg viewBox="0 0 260 130" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" class="${boss ? "boss-art" : "qte-art"}">
    <path opacity=".3" d="M8 37h30l18 18h148l18-18h30M8 95h30l18-18h148l18 18h30"/>
    ${subject}<circle cx="23" cy="66" r="4"/><circle cx="237" cy="66" r="4"/>
  </svg>`;
}
