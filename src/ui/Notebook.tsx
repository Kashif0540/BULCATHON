import { TOPIC_CLAUSE, type NoteId } from '../game/state';
import { FragmentsTray } from './Chrome';
import { Dialog } from './Dialog';
import { useGame } from './GameContext';
import { WingPlan } from './WingPlan';

/** 📓 Every clue the player has uncovered, plus the fragments. Bottom sheet on mobile. */
export function Notebook({ onClose }: { onClose: () => void }) {
  const { run, puzzle } = useGame();

  const render = (id: NoteId) => {
    switch (id) {
      case 'wing':
        return (
          <li key={id} className="note">
            <h3>🦋 Wing sketch</h3>
            <p>Drawn on the butterfly's wings when it landed on a dead bookmark.</p>
            <WingPlan plan={puzzle.garden.plan} size={34} />
          </li>
        );
      case 'inkLine':
        return (
          <li key={id} className="note">
            <h3>🍋 Ink between the clauses</h3>
            <p className="note-ink">"Warm the clause about {puzzle.ink.topic}."</p>
            <p className="note-sub">(Clause {TOPIC_CLAUSE[puzzle.ink.topic]}, read in dark mode.)</p>
          </li>
        );
      case 'inkLetters':
        return (
          <li key={id} className="note">
            <h3>🔥 Scorched letters</h3>
            <p className="scorch-row" aria-label={`Letters with their numbers: ${puzzle.ink.letters.map((l) => `${l.char} ${l.order}`).join(', ')}`}>
              {puzzle.ink.letters.map((l, i) => (
                <span key={i} className="scorch" aria-hidden="true">
                  {l.char}
                  <sup>{l.order}</sup>
                </span>
              ))}
            </p>
          </li>
        );
      case 'tunnel':
        return (
          <li key={id} className="note">
            <h3>🪨 Scratched in the tunnel</h3>
            <p className="note-ink">"The Wing Code names the pipes. The Ink decides the direction."</p>
          </li>
        );
    }
  };

  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <Dialog labelledBy="nb-title" onClose={onClose} className="sheet">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id="nb-title">📓 Notebook</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close <span aria-hidden="true">✕</span>
          </button>
        </div>
        <h3 className="sheet-sub">Fragments</h3>
        <FragmentsTray />
        <h3 className="sheet-sub">Clues found</h3>
        {run.notebook.length === 0 ? (
          <p className="muted">Nothing yet. Clues you uncover are saved here automatically.</p>
        ) : (
          <ul className="notes">{run.notebook.map(render)}</ul>
        )}
        <p className="muted small">Shortcut: N opens and closes the notebook.</p>
      </Dialog>
    </div>
  );
}
