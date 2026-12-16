import { useGame } from '../../ui/GameContext';
import grassUrl from './art/grass.svg';
import landscapeUrl from './art/landscape.svg';

/**
 * Level 1 backdrop: an original meadow landscape. It sits behind the scrolling
 * page (it does not scroll), starts wilted and grey, and its colour fades back
 * in as the garden grows. Only opacity is animated.
 */
export function Meadow() {
  const { run } = useGame();
  const planted = run.l1.placement.filter(Boolean).length;
  const bloom = run.l1.solved ? 1 : run.l1.wingsSeen ? 0.2 + planted * 0.12 : 0;
  const layer = (cls: string, style?: React.CSSProperties) => (
    <div className={`meadow-layer ${cls}`} style={style}>
      <div className="meadow-land" style={{ backgroundImage: `url(${landscapeUrl})` }} />
      <div className="meadow-grass meadow-grass-back" style={{ backgroundImage: `url(${grassUrl})` }} />
      <div className="meadow-grass meadow-grass-front" style={{ backgroundImage: `url(${grassUrl})` }} />
    </div>
  );
  return (
    <div className="meadow" aria-hidden="true">
      {layer('meadow-wilted')}
      {layer('meadow-colour', { opacity: bloom })}
      <div className="meadow-night" />
    </div>
  );
}
