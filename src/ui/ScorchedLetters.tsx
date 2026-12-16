import type { InkLetter } from '../game/puzzle';

/**
 * The scorched ink letters from Level 2. Each letter sits on its own tile with its
 * order number in a high-contrast badge, so it's always clear which number belongs
 * to which letter (used in the warmed clause and in the notebook).
 */
export function ScorchedLetters({ letters, animate = false }: { letters: readonly InkLetter[]; animate?: boolean }) {
  return (
    <p
      className={`scorch-row ${animate ? 'is-animated' : ''}`}
      aria-label={`Scorched letters, each with an order number: ${letters.map((l) => `${l.char} is number ${l.order}`).join(', ')}`}
    >
      {letters.map((l, k) => (
        <span key={k} className="scorch" style={{ ['--k' as string]: k }} aria-hidden="true">
          <span className="scorch-char">{l.char}</span>
          <span className="scorch-num">{l.order}</span>
        </span>
      ))}
    </p>
  );
}
