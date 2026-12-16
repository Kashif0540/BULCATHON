/** Original SVG/CSS art for the things on the Level 3 wall. All decorative (aria-hidden). */

/** Decoy poster 1: a pixel-art gig poster. Glued flat. */
export function PixelFestArt() {
  const blocks: [number, number, string][] = [];
  const cols = ['#ff5d8f', '#ffd23f', '#3bceac', '#5b8cff', '#ff8c42'];
  for (let i = 0; i < 42; i++) {
    const x = 20 + (i % 7) * 30;
    const y = 150 + Math.floor(i / 7) * 22;
    if ((i * 7 + 3) % 5 !== 0) blocks.push([x, y, cols[(i * 3) % cols.length]]);
  }
  return (
    <svg viewBox="0 0 240 330" className="poster-art" aria-hidden="true" focusable="false">
      <rect width="240" height="330" fill="#14122b" />
      {blocks.map(([x, y, c], i) => (
        <rect key={i} x={x} y={y} width="24" height="16" fill={c} opacity="0.9" />
      ))}
      <text x="120" y="70" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize="34" fontWeight="800" fill="#ffd23f" letterSpacing="2">
        PIXEL
      </text>
      <text x="120" y="110" textAnchor="middle" fontFamily="ui-monospace, Consolas, monospace" fontSize="34" fontWeight="800" fill="#ff5d8f" letterSpacing="2">
        FEST
      </text>
      <text x="120" y="300" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="12" fill="#cfd3ff">
        8-bit bands · Warehouse 404
      </text>
      <rect x="150" y="12" width="80" height="22" rx="4" fill="#ff5d8f" transform="rotate(8 190 23)" />
      <text x="190" y="28" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="12" fontWeight="800" fill="#14122b" transform="rotate(8 190 23)">
        SOLD OUT
      </text>
    </svg>
  );
}

/** Decoy poster 2: a retro disco flyer. Glued flat. */
export function DiscoArt() {
  return (
    <svg viewBox="0 0 240 330" className="poster-art" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="discoBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb347" />
          <stop offset="1" stopColor="#e0475b" />
        </linearGradient>
      </defs>
      <rect width="240" height="330" fill="url(#discoBg)" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M120 150 L${120 + Math.cos((i / 12) * Math.PI * 2) * 200} ${150 + Math.sin((i / 12) * Math.PI * 2) * 200}`} stroke="#fff3c4" strokeOpacity="0.25" strokeWidth="10" />
      ))}
      <circle cx="120" cy="150" r="52" fill="#d7dbe3" />
      {Array.from({ length: 36 }, (_, i) => (
        <rect key={i} x={84 + (i % 6) * 12} y={114 + Math.floor(i / 6) * 12} width="10" height="10" fill={i % 3 ? '#eef1f6' : '#aab2c0'} />
      ))}
      <circle cx="120" cy="150" r="52" fill="none" stroke="#7d8597" strokeWidth="3" />
      <text x="120" y="52" textAnchor="middle" fontFamily="Georgia, serif" fontSize="26" fontStyle="italic" fontWeight="700" fill="#3b0d2a">
        Dial-Up Disco
      </text>
      <text x="120" y="250" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="15" fontWeight="700" fill="#3b0d2a">
        Every Friday
      </text>
      <text x="120" y="272" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="12" fill="#3b0d2a">
        56k beats · free entry
      </text>
    </svg>
  );
}

export function ClockArt() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="46" fill="#2b2a30" />
      <circle cx="50" cy="50" r="40" fill="#f4efe3" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <line key={i} x1={50 + Math.sin(a) * 33} y1={50 - Math.cos(a) * 33} x2={50 + Math.sin(a) * 37} y2={50 - Math.cos(a) * 37} stroke="#2b2a30" strokeWidth={i % 3 ? 1.5 : 3} />;
      })}
      {/* 11:59 forever */}
      <line x1="50" y1="50" x2="47" y2="27" stroke="#2b2a30" strokeWidth="4" strokeLinecap="round" />
      <line x1="50" y1="50" x2="48.5" y2="17" stroke="#2b2a30" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="50" cy="50" r="3" fill="#c0392b" />
    </svg>
  );
}

export function VentArt() {
  return (
    <svg viewBox="0 0 120 80" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="116" height="76" rx="6" fill="#9a9aa2" stroke="#5f5f68" strokeWidth="3" />
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x="12" y={12 + i * 10} width="96" height="5" rx="2" fill="#2c2c32" />
      ))}
      {[[8, 8], [112, 8], [8, 72], [112, 72]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.5" fill="#5f5f68" />
      ))}
    </svg>
  );
}

export function SwitchArt({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 50 80" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="46" height="76" rx="6" fill="#efeae0" stroke="#b9b2a4" strokeWidth="2" />
      <rect x="17" y="22" width="16" height="36" rx="3" fill="#d6cfc2" />
      <rect x="18" y={on ? 23 : 39} width="14" height="18" rx="3" fill="#fbf8f2" stroke="#b9b2a4" />
    </svg>
  );
}
