// Generates the original Level 1 meadow art (no external images).
//   node scripts/gen-landscape.mjs
// Writes src/levels/level1/art/landscape.svg and grass.svg. Deterministic (seeded).
import fs from 'node:fs';

let s = 20261216;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const r = (a, b) => a + rnd() * (b - a);
const f = (n) => n.toFixed(1);

// ---------------------------------------------------------------- landscape
const W = 1600,
  H = 900;
const trees = [];
for (let x = 30; x < W; x += r(26, 60)) {
  const y = 548 + Math.sin(x / 210) * 22 + r(-6, 6);
  const rad = r(16, 30);
  const shade = ['#4f8f4a', '#5c9d52', '#457f42', '#66a85a'][Math.floor(r(0, 4))];
  trees.push(`<rect x="${f(x - 2.5)}" y="${f(y)}" width="5" height="${f(rad * 0.9)}" fill="#6b4f37"/>`);
  trees.push(`<circle cx="${f(x)}" cy="${f(y - rad * 0.4)}" r="${f(rad)}" fill="${shade}"/>`);
  trees.push(`<circle cx="${f(x - rad * 0.35)}" cy="${f(y - rad * 0.55)}" r="${f(rad * 0.45)}" fill="#ffffff" opacity="0.08"/>`);
}
const flowers = [];
const petals = ['#ff8fb1', '#ffd34f', '#ffffff', '#c39bff', '#ff9e5e', '#8fd3ff'];
for (let i = 0; i < 260; i++) {
  const y = r(700, 895);
  const x = r(0, W);
  const size = 1.5 + ((y - 700) / 195) * 4.5; // bigger when closer
  const c = petals[Math.floor(r(0, petals.length))];
  flowers.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(size)}" fill="${c}"/>`);
  if (size > 4) flowers.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(size * 0.35)}" fill="#f7c948"/>`);
}
const cloud = (x, y, sc) =>
  `<g transform="translate(${x} ${y}) scale(${sc})" fill="#ffffff" opacity="0.92">` +
  `<ellipse cx="0" cy="0" rx="90" ry="34"/><ellipse cx="-55" cy="8" rx="55" ry="26"/>` +
  `<ellipse cx="60" cy="10" rx="62" ry="24"/><ellipse cx="10" cy="-22" rx="50" ry="32"/></g>`;

const landscape = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#6fb7ea"/><stop offset="0.55" stop-color="#bfe3f5"/><stop offset="0.8" stop-color="#fbefd2"/>
</linearGradient>
<radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
<stop offset="0" stop-color="#fff7d1"/><stop offset="0.35" stop-color="#ffe89a"/><stop offset="1" stop-color="#ffe89a" stop-opacity="0"/>
</radialGradient>
<linearGradient id="near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6cb35a"/><stop offset="1" stop-color="#3f8a39"/></linearGradient>
<linearGradient id="front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa64a"/><stop offset="1" stop-color="#2f7a30"/></linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<circle cx="1250" cy="190" r="220" fill="url(#sun)"/>
<circle cx="1250" cy="190" r="62" fill="#fff4c4"/>
${cloud(260, 150, 1.1)}${cloud(720, 95, 0.75)}${cloud(1500, 270, 0.9)}${cloud(980, 300, 0.55)}
<path d="M0 520 C180 430 330 470 470 440 C640 400 760 470 930 430 C1100 390 1260 450 1400 420 C1500 400 1560 430 1600 425 L1600 900 L0 900 Z" fill="#a6cdbf"/>
<path d="M0 575 C200 520 380 560 560 535 C760 505 900 565 1100 540 C1300 515 1450 560 1600 545 L1600 900 L0 900 Z" fill="#8cc485"/>
${trees.join('')}
<path d="M0 640 C220 590 420 630 640 615 C880 598 1040 650 1260 630 C1420 616 1520 640 1600 632 L1600 900 L0 900 Z" fill="url(#near)"/>
<path d="M0 720 C260 690 520 730 800 712 C1080 694 1320 735 1600 715 L1600 900 L0 900 Z" fill="url(#front)"/>
<path d="M760 900 C780 820 820 760 900 712 L930 712 C870 770 850 830 860 900 Z" fill="#d9c79a" opacity="0.55"/>
${flowers.join('')}
</svg>
`;

// ---------------------------------------------------------------- grass strip (tiles horizontally)
const GW = 400,
  GH = 140;
const blades = [];
const greens = ['#2f7d2c', '#3a8f35', '#4aa040', '#2a6e28', '#56ad48'];
for (let i = 0; i < 150; i++) {
  const x = r(-10, GW + 10);
  const h = r(50, GH - 4);
  const lean = r(-26, 26);
  const w = r(3, 7);
  const c = greens[Math.floor(r(0, greens.length))];
  blades.push(
    `<path d="M${f(x - w)} ${GH} Q${f(x + lean * 0.3)} ${f(GH - h * 0.55)} ${f(x + lean)} ${f(GH - h)} Q${f(x + lean * 0.3 + w * 0.4)} ${f(GH - h * 0.5)} ${f(x + w)} ${GH} Z" fill="${c}"/>`,
  );
}
// Wrap the edges so the tile repeats seamlessly.
const grass = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GW} ${GH}" preserveAspectRatio="none">
<rect y="${GH - 14}" width="${GW}" height="14" fill="#2a6e28"/>
${blades.join('')}
</svg>
`;

fs.mkdirSync('src/levels/level1/art', { recursive: true });
fs.writeFileSync('src/levels/level1/art/landscape.svg', landscape);
fs.writeFileSync('src/levels/level1/art/grass.svg', grass);
console.log('landscape', landscape.length, 'bytes; grass', grass.length, 'bytes');
