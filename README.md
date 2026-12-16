# The Last Tab

A five-minute browser escape room for **BULCATHON 2026: Escape the Internet**.

> You opened one tab too many. Now only one is left, "New Tab", inside a fictional browser called **NeverClose**. It will not close. Every exit loops back to the same page.

The internet traps you by making you chase things. You escape by **stopping, looking closer and patiently digging your way out**:

| Level | Page | Mechanic | Teaches | Gives you |
|---|---|---|---|---|
| 1 | `neverclose://newtab`: The New Tab | Observe (stop chasing), then **arrange** flowers in a 3×3 garden | *Stop chasing* | **Fragment A: Wing Code**, an ordered sequence of 4 symbols |
| 2 | `neverclose://terms`: Terms & Conditions | Hidden **reveal** (dark mode + heat), then **decode** an ordered message | *Read the fine print* | **Fragment B: The Ink**, a word that means "reverse the order" |
| 3 | `neverclose://wall`: The Wall | **Search** a cluttered wall for the one loose poster, then **route-finding** with both fragments | *Patience, and use what you carry* | The way out |

No login, no payment, no backend. Everything (art, music and sound) is original and generated in code.

---

## Quick start

Requires Node 18+.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 29 unit tests (Vitest), incl. 500 random seeds solved through the real reducer
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ at http://localhost:4173
```

- `?seed=demo` (e.g. `http://localhost:5173/?seed=demo`) always produces the same puzzle. Use it for the live demo. In demo mode Restart keeps the demo seed.
- Print the worked answers for any seed: `npx vite-node scripts/solution.ts [seed]`.

### Deploy (static site)

`vite.config.ts` sets `base: './'`, so the build works from any sub-path.

- **GitHub Pages (live):** https://kashif0540.github.io/BULCATHON/. Every push to `main` runs `.github/workflows/deploy.yml`, which installs, tests, builds and force-pushes `dist/` to the `gh-pages` branch. Pages serves that branch (*Settings → Pages → Deploy from a branch → `gh-pages` / root*).
- **Netlify:** build command `npm run build`, publish directory `dist`.
- **Vercel:** framework preset *Vite*, output `dist`.
- **Anywhere else:** upload the contents of `dist/`.

`SOLUTION_KEY.md` is git-ignored and is never part of the build.

---

## Game rules (what to explain to judges)

**The clock.** One 05:00 countdown starts only when you press **Start**, and runs across all three levels. It is stored as an absolute `endTime = Date.now() + 300000`, and the remaining time is recomputed from it every tick. Background tabs, reloads and closing the page cannot pause or reset it.

**Late answers never win.** Every puzzle action carries the time it happened. The reducer runs `assertPlayable()` first: if `now >= endTime` the run becomes `timeout` and the answer is rejected. A tie goes to the clock. Only the final pipe in Level 3 can trigger a win. See `src/game/state.ts` and the tests in `src/game/game.test.ts`.

**Locks.** The current level only advances when its `solved` flag is set. Any saved or synced run passes through `sanitizeRun()`, which caps the level at what has really been solved and re-derives the fragments from the seed. Editing storage, the URL hash or history cannot skip ahead.

**Fragments.** A and B appear in the tray (always visible on desktop, one tap away in the 🎒 bag on mobile) and in the 📓 notebook. Wrong answers never remove fragments or clues.

**The reverse rule.** Fragment B is always a phrase meaning *reverse the order* (BACKWARDS / REVERSE / LAST TO FIRST). The tunnel's route is Fragment A read last to first. Every junction also offers the *forward*-order pipe as a trap, so Fragment A alone always floods you back to the start.

**Restart** (after a win or a timeout) resets the clock to 05:00 (not running), clears fragments, clues, hints and the notebook, relocks Levels 2 and 3, and creates a **new random seed**. The garden plan, decoys, landing order, ink topic, phrase and pipe layout all change.

**Endings.** *The Close Call* (≤ 30 s left) > *The Gardener* (no hints) > *The Persistent One* (≥ 5 wrong attempts) > *The Reader* (used hints). The win screen recaps this run's actual fragments, clause and route.

### Controls

| | Desktop | Mobile |
|---|---|---|
| Interact | Click, drag where it makes sense | Tap (dragging is never required) |
| Keyboard | Tab / Enter / arrow keys; garden: 1–6 pick, Enter plant, Backspace clear | n/a |
| Shortcuts | **H** hint · **D** dark mode · **N** notebook · **M** mute | Tools in the bottom bar, 🎒 = fragments + notebook |

---

## Project structure

```
src/
  game/          pure TypeScript rules + Vitest tests
    state.ts       the central state machine (reducer, assertPlayable, endings, sanitizeRun)
    puzzle.ts      seeded puzzle generation (every answer derives from one seed)
    validate.ts    answer checks, timer maths
    solver.ts      plays any seed using only on-screen information (used by tests)
    storage.ts     localStorage with an in-memory fallback
    rng.ts, constants.ts
  levels/        one folder per level (level1 butterfly + garden, level2 terms, level3 poster + tunnel)
  ui/            browser frame, HUD, timer, tray, notebook, dialogs, start/resume/win/timeout screens
  audio/         Web Audio engine: all music and sound synthesised in code
scripts/solution.ts   prints the worked answers for a seed
```

## Persistence and replay

`localStorage` keys use the prefix `lasttab.v1.`:

- `run`: seed, endTime, status, level, per-level progress, fragments, notebook, hints and wrong attempts, finishedAt
- `stats`: plays, escapes, best time, last ending
- `settings`: muted, volume, reduced-motion override

If storage is blocked (private mode, quotas), the game falls back to memory and keeps working. Reloading mid-run shows a **Resume** screen ("The clock never stops."). If time ran out while the page was closed, you land on the timeout screen. With two tabs open, a `storage` listener keeps them in sync and shows "This run continued in another tab".

## Accessibility and devices

- Mobile-first from 360 px. Tested at 360×740 (touch), 390×844, 740×360 and 844×390 landscape, 768×1024, 1024×768, 1280×800 and 1440×900. Uses `100dvh`, safe-area insets, `overscroll-behavior: none` and `touch-action`, and every target is at least 44 px.
- The whole game is playable with the keyboard alone (verified by an automated keyboard-only run).
- Colour is always paired with a symbol and a name (Red ▲, Blue ●, Yellow ■, Purple ◆, Green ★, Orange ✚). The timer's amber and red states also show ⚠.
- An `aria-live` region carries all feedback. The timer is announced at 4, 3, 2 and 1 minutes and at 30 seconds left.
- `prefers-reduced-motion` is respected, with an override on the Start screen. Animations use only `transform` and `opacity`.
- Hidden clues (wing plan, ink, letters, tunnel text) are **not in the DOM** until revealed.
- Lighthouse (mobile, production build): Performance 99 · Accessibility 100 · Best Practices 100.

## Tools used

- React 18 + TypeScript + Vite 5, Vitest for unit tests
- Web Audio API (all sound synthesised at runtime)
- Playwright (driving Microsoft Edge) for automated play-throughs on desktop, a 360 px touch screen and keyboard-only, plus edge-case checks. These scripts were run locally and are not shipped.
- Lighthouse for performance and accessibility audits
- Claude Code (AI coding agent) for implementation, following our team's design brief

## Credits

- **Quote** in Level 1's "Tip of the day": *"If you spend your time chasing butterflies, they'll fly away. But if you spend your time making a beautiful garden, the butterflies will come."* A popular saying.
- **Art:** all illustrations (butterfly, Level 1 meadow landscape and grass, poster for the fictional "Starlight Parade", tunnel, garden) are original SVG/CSS made for this project. The meadow is generated by `scripts/gen-landscape.mjs`. Interface glyphs are standard Unicode/emoji characters rendered by the system font.
- **Audio:** none. Every sound and music loop is generated in code with the Web Audio API, so there are no audio files.
- Levels are loosely *inspired by* familiar film moments, but use no film names, characters, images, quotes or music.

---

## Demo script (3–5 minutes)

Open two browser windows before the demo:

- **Window B (timeout run):** open the game (no seed), press **Start** about 5 minutes before you present, and leave it running.
- **Window A (live run):** open `…/?seed=demo` (answers in `SOLUTION_KEY.md`).

1. **(0:00) Start screen.** Point out the goal, the controls and the rule: "05:00, starts on Start, never stops". Press **Start**.
2. **(0:20) Level 1.** Click the tab's ✕ and it becomes a butterfly. Try to catch it 3 times ("You'll never catch me like that"). Stop moving. It lands and opens its wings to show the plan, saved to 📓.
3. **(0:50) Wrong answer.** Plant only one flower and press *Let it grow*: "1 of 4 flowers are where the butterfly remembers." **Recover** by planting the rest. Butterflies land in order and give Fragment A.
4. **(1:30) Level 2.** Press *Accept All* (it's a trap and scrolls you back). Read the 🍋 footnote and toggle 🌙 to reveal the ink. Use 🖍 on the right clause, read the numbered letters, and sign. Show one wrong signature first if time allows.
5. **(2:30) Level 3.** Search the cluttered wall: poke the clock or a glued poster (they don't move), then find the loose corner on *Starlight Parade*, peel it and read the stone clue. **Explain one rule:** "Fragment B says *reverse*, so the route is Fragment A backwards. Each junction also offers the forward-order pipe as a trap." Optionally show a flood, then escape. The win screen shows the recap and ending title, and the clock is stopped.
6. **(3:30) Restart.** Show the clock back at 05:00 (not running), fragments 🔒 and levels relocked.
7. **(3:50) Timeout.** Switch to Window B, which hits 00:00 and shows the timeout screen. Show that the controls are disabled, then press Restart.
8. **(4:20) Improvement we tested.** Show `PROCESS.md`: the mobile toast that blocked "Let it grow", how we found it and how we verified the fix.
