import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { clamp } from '../lib/time';

type Drag = 'start' | 'end' | 'playhead' | null;

interface Props {
  duration: number;
  start: number;
  end: number;
  current: number;
  onChangeStart: (t: number) => void;
  onChangeEnd: (t: number) => void;
  onScrub: (t: number) => void;
  /** Fired when a playhead drag begins / ends, so the owner can pause playback. */
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
}

export function Timeline({
  duration,
  start,
  end,
  current,
  onChangeStart,
  onChangeEnd,
  onScrub,
  onScrubStart,
  onScrubEnd,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag>(null);

  const pct = (t: number) => (duration > 0 ? clamp(t / duration, 0, 1) * 100 : 0);

  const timeAtClientX = useCallback(
    (clientX: number): number => {
      const el = trackRef.current;
      if (!el || duration <= 0) return 0;
      const rect = el.getBoundingClientRect();
      const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
      return ratio * duration;
    },
    [duration],
  );

  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const t = timeAtClientX(e.clientX);
      if (drag === 'start') {
        onChangeStart(Math.min(t, end - 0.05));
      } else if (drag === 'end') {
        onChangeEnd(Math.max(t, start + 0.05));
      } else {
        onScrub(t);
      }
    };
    const up = () => {
      if (drag === 'playhead') onScrubEnd?.();
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [drag, end, start, timeAtClientX, onChangeStart, onChangeEnd, onScrub, onScrubEnd]);

  // Knobs are the only drag targets for start/end; stopping propagation keeps the
  // track's own handler (which moves the playhead) from also firing.
  const grab = (which: 'start' | 'end') => (e: ReactPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDrag(which);
  };

  return (
    <div className="timeline">
      <div
        className={`track${drag === 'playhead' ? ' scrubbing' : ''}`}
        ref={trackRef}
        onPointerDown={(e) => {
          // Press anywhere on the track (or the playhead knob, which bubbles here)
          // jumps the playhead there and keeps dragging it.
          if (e.button !== 0) return;
          e.preventDefault();
          onScrubStart?.();
          onScrub(timeAtClientX(e.clientX));
          setDrag('playhead');
        }}
      >
        <div
          className="selection"
          style={{ left: `${pct(start)}%`, right: `${100 - pct(end)}%` }}
        />
        <div className="marker start" style={{ left: `${pct(start)}%` }}>
          <div
            className="knob"
            onPointerDown={grab('start')}
            role="slider"
            aria-label="Clip start"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={start}
            tabIndex={0}
          />
        </div>
        <div className="marker end" style={{ left: `${pct(end)}%` }}>
          <div
            className="knob"
            onPointerDown={grab('end')}
            role="slider"
            aria-label="Clip end"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={end}
            tabIndex={0}
          />
        </div>
        <div className="marker playhead" style={{ left: `${pct(current)}%` }}>
          <div
            className="knob"
            role="slider"
            aria-label="Playhead"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={current}
          />
        </div>
      </div>
    </div>
  );
}
