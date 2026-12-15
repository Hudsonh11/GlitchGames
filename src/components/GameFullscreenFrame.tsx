import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** One persistent frame for every game; fullscreen never remounts the game. */
export default function GameFullscreenFrame({ title, children }: { title: string; children: React.ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [native, setNative] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const active = native || expanded;

  useEffect(() => {
    const sync = () => setNative(Boolean(frame.current && document.fullscreenElement && frame.current.contains(document.fullscreenElement)));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  useEffect(() => {
    if (!active) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setExpanded(false); };
    window.addEventListener('keydown', onKey);
    // Notify canvas-based games that the available space changed.
    const resize = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(resize);
      window.dispatchEvent(new Event('resize'));
    };
  }, [active]);

  const toggle = async () => {
    if (native) {
      try { await document.exitFullscreen(); } catch { /* Browser may already have exited. */ }
    } else if (expanded) {
      setExpanded(false);
    } else {
      try {
        if (!frame.current?.requestFullscreen) throw new Error('Fullscreen unavailable');
        await frame.current.requestFullscreen();
      } catch {
        // iPhone and embedded browsers can deny native fullscreen.
        setExpanded(true);
      }
    }
  };

  return (
    <div ref={frame} className={`game-fullscreen-frame ${active ? 'game-frame-expanded' : ''}`} data-testid="game-fullscreen-frame">
      <div className="game-frame-toolbar">
        <span className="font-display text-sm font-semibold truncate">{title}</span>
        <Button variant="outline" size="sm" onClick={toggle} aria-pressed={active} className="gap-2 shrink-0">
          {active ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          {active ? 'Exit fullscreen' : 'Fullscreen'}
        </Button>
      </div>
      <div className="game-frame-content">{children}</div>
    </div>
  );
}
