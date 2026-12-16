# Process log: one change we made and tested

The question paper asks teams to "save one change you made and tested". Copy the template for each change; one real entry from this build is filled in below.

---

## Template

| Field | Entry |
|---|---|
| **Date / time** | |
| **What we noticed** (bug, confusing moment, playtest note) | |
| **Prompt we gave the AI tool** (or the manual change) | |
| **Result** (what changed, files touched) | |
| **Before** (screenshot / clip / observed behaviour) | |
| **After** (screenshot / clip / observed behaviour) | |
| **How we tested it** | |
| **Outcome** | kept / reverted / adjusted |

---

## Entry 1: the feedback toast blocked "Let it grow 🌱" on phones

| Field | Entry |
|---|---|
| **Date** | 16 Dec 2026, during the first automated mobile play-through |
| **What we noticed** | On a 360 px touch screen, a wrong garden check shows the message *"The butterflies circle… but don't land. 1 of 4 flowers…"* as a toast above the bottom tool bar. The toast sat exactly on top of the **Let it grow 🌱** button and swallowed the tap, so a player who planted the rest of the garden could not submit again until the toast faded about 7 s later. The automated mobile run timed out at this exact step. On the same screen the seed tray was also cut off on the right (Yellow and Orange were half hidden). |
| **Prompt** | "On mobile the feedback toast covers and blocks the Let it grow button after a wrong answer, and the seed tray overflows at 360 px. Make the toast never block taps on the game, keep its ✕ clickable, and make the six seed buttons fit in two rows of three at 360 px without losing the colour name or symbol." |
| **Result** | `src/styles.css`: `.feedback { pointer-events: none }` with `.feedback-x { pointer-events: auto }`, so taps pass through the toast to the game. The seed buttons were changed to a stacked layout (symbol above the colour name, key number in the corner) with `min-width: 0` so the 3-column grid fits. |
| **Before** | Mobile run failed: `waitForSelector('Before you leave, please accept…')` timed out because the final tap landed on the toast. Screenshot: seed tray clipped at the right edge, toast over the submit button. |
| **After** | Mobile run passes end to end: wrong garden → recover → Fragment A → wrong clause → wrong signature (length) → wrong signature (order) → Fragment B → swipe-peel → flood → escape → restart, with **0 page errors**. Screenshot: all six seeds visible as two rows of three. |
| **How we tested** | Re-ran the same scripted play-through on a 360×740 touch viewport, then the desktop-mouse and keyboard-only runs to make sure nothing else broke, plus the 29 unit tests. |
| **Outcome** | Kept. |

### Smaller tested changes

- **Landing butterflies overlapped neighbouring plots.** In the desktop bloom screenshot, the little butterflies sat on the corner of each plot and looked like they belonged to the next one. We moved them to the top-centre of their own plot and re-checked the screenshot.
- **Screen-reader labels didn't match the visible text** on the Sound and Notebook buttons (Lighthouse "label-content-name-mismatch"). We changed the labels to start with the visible words and re-ran Lighthouse.
