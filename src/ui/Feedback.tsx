import { useEffect } from 'react';
import { hintFor } from '../game/state';
import { useGame } from './GameContext';

/** Shared feedback line. Also the aria-live region for every game message. */
export function FeedbackBar() {
  const { state, dispatch } = useGame();
  const fb = state.feedback;
  useEffect(() => {
    if (!fb) return;
    const t = window.setTimeout(() => dispatch({ type: 'CLEAR_FEEDBACK' }), fb.tone === 'error' ? 7000 : 6000);
    return () => window.clearTimeout(t);
  }, [fb, dispatch]);
  return (
    <div className="feedback-wrap">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {fb?.text ?? ''}
      </div>
      {fb && (
        <div key={fb.id} className={`feedback feedback-${fb.tone}`} aria-hidden="true">
          <span className="feedback-icon">{fb.tone === 'error' ? '✗' : fb.tone === 'success' ? '✔' : 'ℹ'}</span>
          <span>{fb.text}</span>
          <button type="button" className="feedback-x" tabIndex={-1} onClick={() => dispatch({ type: 'CLEAR_FEEDBACK' })}>
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

export function HintPanel() {
  const { state, dispatch } = useGame();
  if (state.hintOpen === null) return null;
  const text = hintFor(state.hintOpen, state.run);
  return (
    <div className="hint" role="note" aria-label="Hint">
      <span className="hint-icon" aria-hidden="true">
        💡
      </span>
      <p>
        <strong>Hint:</strong> {text}
      </p>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => dispatch({ type: 'CLOSE_HINT' })} aria-label="Close hint">
        ✕
      </button>
      <span className="sr-only" aria-live="polite">
        Hint: {text}
      </span>
    </div>
  );
}
