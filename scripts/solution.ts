/**
 * Prints the full worked solution for a seed (default: "demo").
 *   npx vite-node scripts/solution.ts            -> demo seed
 *   npx vite-node scripts/solution.ts <seed>     -> any seed
 * For judges / the private solution key only. The game never prints seeds or answers.
 */
import { FLOWER_BY_ID, flowerLabel, type FlowerId } from '../src/game/constants';
import { generatePuzzle } from '../src/game/puzzle';
import { playThrough, solve } from '../src/game/solver';
import { TOPIC_CLAUSE } from '../src/game/state';

const seed = process.argv[2] ?? 'demo';
const p = generatePuzzle(seed);
const s = solve(seed);
const sym = (ids: readonly FlowerId[]) => ids.map((f) => `${FLOWER_BY_ID[f].symbol} ${flowerLabel(f)}`).join(' → ');

const grid = [0, 1, 2]
  .map((r) =>
    '| ' +
    [0, 1, 2]
      .map((c) => {
        const f = p.garden.plan[r * 3 + c];
        return f ? `${FLOWER_BY_ID[f].symbol} ${FLOWER_BY_ID[f].name}` : '·';
      })
      .join(' | ') +
    ' |',
  )
  .join('\n');

console.log(`## Worked answers for seed \`${seed}\`

### Level 1: The New Tab
- Butterfly lands on dead bookmark #${p.garden.bookmark + 1} (${['GeoPages', 'Dial-up Café', 'MyFriendSpace', 'FlashArcade'][p.garden.bookmark]}).
- Wing plan (row 1 at the top):

|   |   |   |
|---|---|---|
${grid}

- Decoy flowers in the tray: ${p.garden.decoys.map(flowerLabel).join(', ')}.
- Plant: ${s.placement.map(({ cell, flower }) => `row ${Math.floor(cell / 3) + 1} col ${(cell % 3) + 1} = ${flowerLabel(flower)}`).join('; ')}.
- Butterflies land in this order, giving **Fragment A (Wing Code): ${sym(s.fragmentA)}**

### Level 2: Terms & Conditions
- Dark mode reveals, between clauses ${p.ink.afterClause} and ${p.ink.afterClause + 1}: "Warm the clause about ${p.ink.topic}."
- Highlighter on clause ${s.warmClause} (${p.ink.topic}). Letters appear as: ${p.ink.letters.map((l) => `${l.char}${l.order}`).join(' ')}
- Read by number: **${s.signature}**. Sign with \`${s.signature}\` (case, spaces and hyphens ignored).
- **Fragment B (The Ink): "${s.fragmentB}"**: means "reverse the order".

### Level 3: The Wall
- Peel the bottom-right corner (drag/swipe, Enter on the corner, or the Peel button).
- Route = Fragment A reversed: **${sym(s.route)}**
${p.junctions.map((opts, j) => `- Junction ${j + 1}: pipes shown ${opts.map((f) => FLOWER_BY_ID[f].symbol + ' ' + FLOWER_BY_ID[f].name).join(', ')} → take **${FLOWER_BY_ID[s.route[j]].symbol} ${FLOWER_BY_ID[s.route[j]].name}** (forward-order trap: ${FLOWER_BY_ID[p.fragmentA[j]].name})`).join('\n')}

Reducer check: a full play-through of this seed ends in status **${playThrough(seed).run.status}**. Clause map: ${JSON.stringify(TOPIC_CLAUSE)}.
`);
