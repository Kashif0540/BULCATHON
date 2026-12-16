/** Original SVG poster for a fictional concert. No real artists, films or brands. */
export function PosterArt() {
  return (
    <svg viewBox="0 0 240 330" className="poster-art" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="pSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b1446" />
          <stop offset="0.6" stopColor="#5b2a7a" />
          <stop offset="1" stopColor="#e2725b" />
        </linearGradient>
        <linearGradient id="pCurl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f5e9d4" />
          <stop offset="1" stopColor="#b9a88c" />
        </linearGradient>
      </defs>
      <rect width="240" height="330" fill="url(#pSky)" />
      {[
        [30, 40, 1.6], [70, 22, 1], [120, 50, 2], [180, 30, 1.2], [210, 70, 1.6], [150, 90, 1], [40, 100, 1.1], [95, 82, 1.4], [200, 120, 1],
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#fff8d6" opacity="0.9" />
      ))}
      <path d="M120 60 l4 10 l11 1 l-8 7 l3 11 l-10 -6 l-10 6 l3 -11 l-8 -7 l11 -1 z" fill="#ffd56b" />
      {/* parade balloons */}
      <g opacity="0.95">
        <ellipse cx="60" cy="170" rx="22" ry="26" fill="#ff8fa3" />
        <path d="M60 196 C58 220 64 236 60 262" stroke="#ffe" strokeWidth="1" fill="none" />
        <ellipse cx="178" cy="160" rx="20" ry="24" fill="#7ad1ff" />
        <path d="M178 184 C182 210 174 232 178 262" stroke="#ffe" strokeWidth="1" fill="none" />
        <ellipse cx="120" cy="180" rx="16" ry="19" fill="#ffd56b" />
        <path d="M120 199 C118 220 122 240 120 262" stroke="#ffe" strokeWidth="1" fill="none" />
      </g>
      {/* crowd silhouette */}
      <path d="M0 300 Q10 270 22 290 Q32 262 46 288 Q58 266 70 290 Q84 260 98 288 Q110 268 124 290 Q138 262 150 288 Q164 266 176 290 Q190 262 204 288 Q218 268 240 286 L240 330 L0 330 Z" fill="#170f2c" />
      <text x="120" y="128" textAnchor="middle" fontFamily="Georgia, serif" fontSize="25" fontWeight="700" fill="#fff4d8" letterSpacing="1">
        STARLIGHT
      </text>
      <text x="120" y="152" textAnchor="middle" fontFamily="Georgia, serif" fontSize="25" fontWeight="700" fill="#fff4d8" letterSpacing="3">
        PARADE
      </text>
      <text x="120" y="316" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="10" fill="#f2d9ff">
        One night only · The Old Pier · 9 PM
      </text>
      {/* faint scratches */}
      <g stroke="#ffffff" strokeOpacity="0.25" strokeWidth="0.8">
        <path d="M20 210 l30 -6" />
        <path d="M190 230 l26 8" />
        <path d="M150 20 l18 12" />
      </g>
      {/* curled corner */}
      <path d="M240 302 L240 330 L212 330 Z" fill="#2a2433" />
      <path d="M212 330 Q226 314 240 302 Q230 321 212 330 Z" fill="url(#pCurl)" />
    </svg>
  );
}
