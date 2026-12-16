import { useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import type { FlowerId } from '../../game/constants';
import { WingPlan } from '../../ui/WingPlan';

interface Props {
  /** Element whose box the butterfly must stay inside. */
  areaRef: RefObject<HTMLElement>;
  /** Dead bookmark it lands on when the player is still. */
  landingRef: RefObject<HTMLElement>;
  plan: readonly (FlowerId | null)[];
  active: boolean;
  reducedMotion: boolean;
  onLand: () => void;
  onGrab: (attempts: number) => void;
  onFlee: () => void;
}

const BOX_W = 168;
const BOX_H = 120;
const FLY_SCALE = 0.42;
const FLEE_RADIUS = 120;
const STILL_MS = 3000;

/** The ✕ that flew off the tab. It cannot be caught; it only lands when you stop. */
export function Butterfly({ areaRef, landingRef, plan, active, reducedMotion, onLand, onGrab, onFlee }: Props) {
  const elRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [landed, setLanded] = useState(false);
  const [bubble, setBubble] = useState(false);
  const cb = useRef({ onLand, onGrab, onFlee, active, reducedMotion });
  cb.current = { onLand, onGrab, onFlee, active, reducedMotion };
  const sim = useRef({
    cx: 60,
    cy: 30,
    vx: 0,
    vy: 0,
    tx: 200,
    ty: 120,
    mode: 'fly' as 'fly' | 'land' | 'landed',
    scale: FLY_SCALE,
    lastActive: 0,
    fleeUntil: 0,
    px: -9999,
    py: -9999,
    pt: -1e9,
    attempts: 0,
    W: 300,
    H: 200,
  });

  useEffect(() => {
    const area = areaRef.current;
    const el = elRef.current;
    if (!area || !el) return;
    const s = sim.current;
    s.lastActive = performance.now();

    const measure = () => {
      s.W = Math.max(BOX_W, area.clientWidth);
      s.H = Math.max(BOX_H * 0.6, area.clientHeight);
      clampInto(s.mode === 'landed' ? 1 : FLY_SCALE);
      if (s.mode === 'fly') wander();
      if (s.mode === 'land' || s.mode === 'landed') landingTarget();
    };
    const marginFor = (scale: number) => ({ mx: (BOX_W * scale) / 2 + 4, my: (BOX_H * scale) / 2 + 4 });
    const clampInto = (scale: number) => {
      const { mx, my } = marginFor(scale);
      s.cx = Math.min(Math.max(s.cx, mx), s.W - mx);
      s.cy = Math.min(Math.max(s.cy, my), s.H - my);
    };
    const clampT = (x: number, y: number, scale: number) => {
      const { mx, my } = marginFor(scale);
      return [Math.min(Math.max(x, mx), s.W - mx), Math.min(Math.max(y, my), s.H - my)];
    };
    const wander = () => {
      [s.tx, s.ty] = clampT(Math.random() * s.W, Math.random() * s.H, FLY_SCALE);
    };
    const landingTarget = () => {
      const b = landingRef.current;
      if (!b) return;
      const ar = area.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      [s.tx, s.ty] = clampT(br.left - ar.left + br.width / 2, br.top - ar.top + br.height / 2, 1);
    };
    const toLocal = (e: PointerEvent) => {
      const r = area.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const takeOff = () => {
      if (s.mode !== 'fly') {
        s.mode = 'fly';
        setLanded(false);
      }
    };
    const flee = (fromX: number, fromY: number, now: number) => {
      takeOff();
      let dx = s.cx - fromX;
      let dy = s.cy - fromY;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d;
      dy /= d;
      const jitter = (Math.random() - 0.5) * 1.2;
      const cos = Math.cos(jitter);
      const sin = Math.sin(jitter);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      let [nx, ny] = clampT(s.cx + rx * 230, s.cy + ry * 230, FLY_SCALE);
      // Cornered? Dart sideways instead.
      if (Math.hypot(nx - s.cx, ny - s.cy) < 80) [nx, ny] = clampT(s.cx - ry * 230 * Math.sign(Math.random() - 0.5), s.cy + rx * 230, FLY_SCALE);
      if (Math.hypot(nx - fromX, ny - fromY) < FLEE_RADIUS) [nx, ny] = clampT(s.W - fromX, s.H - fromY, FLY_SCALE);
      s.tx = nx;
      s.ty = ny;
      s.fleeUntil = now + 700;
      cb.current.onFlee();
    };

    const onMove = (e: PointerEvent) => {
      if (!cb.current.active) return;
      const [x, y] = toLocal(e);
      const t = performance.now();
      if (Math.hypot(x - s.cx, y - s.cy) < 220) {
        s.lastActive = t;
        s.px = x;
        s.py = y;
        s.pt = t;
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!cb.current.active) return;
      const [x, y] = toLocal(e);
      const inside = x >= -20 && y >= -20 && x <= s.W + 20 && y <= s.H + 20;
      if (!inside) return;
      const t = performance.now();
      s.lastActive = t;
      s.px = x;
      s.py = y;
      s.pt = t;
      if (Math.hypot(x - s.cx, y - s.cy) < 110) {
        s.attempts++;
        cb.current.onGrab(s.attempts);
        if (s.attempts >= 3) setBubble(true);
        flee(x, y, t);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
      s.lastActive = performance.now();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('keydown', onKey);
    const ro = new ResizeObserver(measure);
    ro.observe(area);
    measure();
    wander();

    let raf = 0;
    let prev = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - prev) / 1000);
      prev = t;
      const rm = cb.current.reducedMotion;
      if (cb.current.active) {
        const recent = t - s.pt < 450;
        const near = Math.hypot(s.px - s.cx, s.py - s.cy) < FLEE_RADIUS;
        if (recent && near && t > s.fleeUntil - 400) flee(s.px, s.py, t);
        else if (s.mode === 'fly' && t - s.lastActive > STILL_MS && t > s.fleeUntil) {
          s.mode = 'land';
          landingTarget();
        }
      }
      if (s.mode !== 'landed') {
        const fleeing = t < s.fleeUntil;
        const base = fleeing ? (rm ? 320 : 560) : s.mode === 'land' ? (rm ? 120 : 170) : rm ? 45 : 85;
        const dx = s.tx - s.cx;
        const dy = s.ty - s.cy;
        const dist = Math.hypot(dx, dy);
        const speed = base * Math.min(1, dist / 70 + (s.mode === 'land' ? 0.15 : 0.35));
        const ux = dist > 0.001 ? dx / dist : 0;
        const uy = dist > 0.001 ? dy / dist : 0;
        const k = Math.min(1, dt * (fleeing ? 7 : 3.5));
        s.vx += (ux * speed - s.vx) * k;
        s.vy += (uy * speed - s.vy) * k;
        // A little flutter bob.
        const bob = rm || s.mode === 'land' ? 0 : Math.sin(t / 180) * 18;
        s.cx += s.vx * dt;
        s.cy += (s.vy + bob) * dt;
        if (s.mode === 'fly' && dist < 14 && t > s.fleeUntil) wander();
        if (s.mode === 'land' && dist < 3) {
          s.mode = 'landed';
          s.cx = s.tx;
          s.cy = s.ty;
          s.vx = s.vy = 0;
          setLanded(true);
          if (cb.current.active) cb.current.onLand();
        }
      }
      const targetScale = s.mode === 'landed' ? 1 : FLY_SCALE;
      s.scale += (targetScale - s.scale) * Math.min(1, dt * (rm ? 20 : 5));
      clampInto(s.scale);
      const angle = s.mode === 'landed' ? 0 : Math.max(-22, Math.min(22, s.vx * 0.06));
      el.style.transform = `translate3d(${(s.cx - BOX_W / 2).toFixed(1)}px, ${(s.cy - BOX_H / 2).toFixed(1)}px, 0) scale(${s.scale.toFixed(3)}) rotate(${angle.toFixed(1)}deg)`;
      const bub = bubbleRef.current;
      if (bub) {
        const bx = Math.min(Math.max(s.cx - 90, 4), s.W - 184);
        bub.style.transform = `translate3d(${bx.toFixed(1)}px, ${Math.max(0, s.cy - (BOX_H * s.scale) / 2 - 52).toFixed(1)}px, 0)`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [areaRef, landingRef]);

  useEffect(() => {
    if (!bubble) return;
    const t = window.setTimeout(() => setBubble(false), 3200);
    return () => window.clearTimeout(t);
  }, [bubble]);

  /** Keyboard "grab" (Enter / Space). Pointer grabs are handled by the pointerdown listener. */
  const onClick = (e: MouseEvent) => {
    if (e.detail !== 0 || !active) return;
    const s = sim.current;
    s.attempts++;
    onGrab(s.attempts);
    if (s.attempts >= 3) setBubble(true);
    s.lastActive = performance.now();
    s.px = s.cx + (Math.random() - 0.5) * 20;
    s.py = s.cy + 10;
    s.pt = performance.now();
  };

  return (
    <>
      <button
        ref={elRef}
        type="button"
        className={`butterfly ${landed ? 'is-landed' : 'is-flying'}`}
        onClick={onClick}
        aria-label={landed ? 'The ✕ butterfly, resting on a dead bookmark with its wings open' : 'The ✕ butterfly, fluttering around. Try to catch it'}
        disabled={!active}
      >
        <svg viewBox="0 0 168 120" width={BOX_W} height={BOX_H} aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="wingA" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--wing-1)" />
              <stop offset="1" stopColor="var(--wing-2)" />
            </linearGradient>
          </defs>
          <g className="wing wing-l">
            <path d="M84 58 C60 6, 14 0, 8 30 C4 52, 40 62, 84 60 Z" fill="url(#wingA)" stroke="var(--wing-edge)" strokeWidth="2" />
            <path d="M84 62 C50 64, 20 80, 28 104 C36 120, 70 104, 84 64 Z" fill="url(#wingA)" stroke="var(--wing-edge)" strokeWidth="2" />
          </g>
          <g className="wing wing-r">
            <path d="M84 58 C108 6, 154 0, 160 30 C164 52, 128 62, 84 60 Z" fill="url(#wingA)" stroke="var(--wing-edge)" strokeWidth="2" />
            <path d="M84 62 C118 64, 148 80, 140 104 C132 120, 98 104, 84 64 Z" fill="url(#wingA)" stroke="var(--wing-edge)" strokeWidth="2" />
          </g>
          <g className="bf-body" stroke="var(--x-ink)" strokeWidth="6" strokeLinecap="round">
            <line x1="76" y1="48" x2="92" y2="72" />
            <line x1="92" y1="48" x2="76" y2="72" />
          </g>
          <g stroke="var(--x-ink)" strokeWidth="2" fill="none" strokeLinecap="round">
            <path d="M82 46 C78 34, 72 30, 68 28" />
            <path d="M86 46 C90 34, 96 30, 100 28" />
          </g>
        </svg>
        {landed && (
          <span className="wing-map">
            <WingPlan plan={plan} size={28} />
          </span>
        )}
      </button>
      {bubble && (
        <div ref={bubbleRef} className="speech" role="status">
          You'll never catch me like that.
        </div>
      )}
    </>
  );
}
