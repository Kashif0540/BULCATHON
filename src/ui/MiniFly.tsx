/** Small original SVG butterfly used for the landing animation. */
export function MiniFly() {
  return (
    <svg className="minifly" viewBox="0 0 40 30" width="40" height="30" aria-hidden="true" focusable="false">
      <g className="mf-wing mf-l">
        <path d="M20 14 C14 0, 2 0, 2 8 C2 14, 12 15, 20 15 Z" fill="var(--wing-1)" />
        <path d="M20 16 C12 16, 5 21, 8 27 C11 30, 18 25, 20 16 Z" fill="var(--wing-2)" />
      </g>
      <g className="mf-wing mf-r">
        <path d="M20 14 C26 0, 38 0, 38 8 C38 14, 28 15, 20 15 Z" fill="var(--wing-1)" />
        <path d="M20 16 C28 16, 35 21, 32 27 C29 30, 22 25, 20 16 Z" fill="var(--wing-2)" />
      </g>
      <path d="M17 11 L23 19 M23 11 L17 19" stroke="var(--x-ink)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
