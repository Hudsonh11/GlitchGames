import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Expand, RotateCcw, Volume2, VolumeX, Pause, Play, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CityWreckEngine } from './city-wreck/engine';
import { GraphicsMode, HudSnapshot, VEHICLES, VehicleId, WEAPONS } from './city-wreck/types';

const CityWreck3D: React.FC<{ onScoreUpdate?: (score: number) => void }> = ({ onScoreUpdate }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const engine = useRef<CityWreckEngine | null>(null);
  const scoreCallback = useRef(onScoreUpdate);
  scoreCallback.current = onScoreUpdate;
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [error, setError] = useState('');
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState<GraphicsMode>('min');
  const look = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let game: CityWreckEngine;
    try {
      game = new CityWreckEngine(element, 'min', setHud, score => scoreCallback.current?.(score));
      engine.current = game;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '3D graphics are unavailable on this device.');
      return;
    }
    const clear = () => {
      Object.assign(game.input, { forward: false, backward: false, left: false, right: false, brake: false, firing: false, joyX: 0, joyY: 0 });
      look.current = null;
    };
    const key = (event: KeyboardEvent, down: boolean) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const keys: Record<string, 'forward' | 'backward' | 'left' | 'right' | 'brake' | 'firing'> = {
        KeyW: 'forward', ArrowUp: 'forward', KeyS: 'backward', ArrowDown: 'backward',
        KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'firing', ShiftLeft: 'brake',
      };
      const action = keys[event.code];
      if (action) { event.preventDefault(); game.input[action] = down; }
      if (down && !event.repeat && event.code === 'KeyE') game.cycleVehicle();
      if (down && !event.repeat && /^[1-4]$/.test(event.key)) {
        const weapon = WEAPONS[Number(event.key) - 1];
        if (weapon) game.setWeapon(weapon.id);
      }
    };
    const down = (event: KeyboardEvent) => key(event, true);
    const up = (event: KeyboardEvent) => key(event, false);
    const visibility = () => { if (document.hidden) { clear(); game.setPaused(true); setPaused(true); } };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', visibility);
      game.dispose(); engine.current = null;
    };
  }, []);

  const hold = (action: 'forward' | 'backward' | 'left' | 'right' | 'firing' | 'brake', value: boolean) => {
    if (engine.current) engine.current.input[action] = value;
  };
  const changeMode = (value: GraphicsMode) => { setMode(value); engine.current?.applyGraphicsPreset(value); };
  const togglePause = () => { const value = !paused; setPaused(value); engine.current?.setPaused(value); };

  return (
    <div className="w-full min-w-0 space-y-3 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-display text-xl font-bold">City Wreck 3D</h2><p className="text-xs text-muted-foreground">{hud?.score.toLocaleString() ?? 0} points · {hud?.tonnageDestroyed ?? 0} tonnes · {hud?.glassShattered ?? 0} glass shattered</p></div>
        <div className="flex flex-wrap items-center gap-1">
          {(['min', 'max'] as const).map(value => <Button key={value} size="sm" variant={mode === value ? 'default' : 'outline'} onClick={() => changeMode(value)}>{value === 'min' ? 'Minimum' : 'Max'}</Button>)}
          <Button size="icon" variant="ghost" aria-label={paused ? 'Resume' : 'Pause'} onClick={togglePause}>{paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</Button>
          <Button size="icon" variant="ghost" aria-label="Reset city" onClick={() => engine.current?.resetCity()}><RotateCcw className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" aria-label={hud?.soundMuted ? 'Enable sound' : 'Mute sound'} onClick={() => engine.current?.setMuted(!hud?.soundMuted)}>{hud?.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</Button>
          <Button size="icon" variant="ghost" aria-label="Fullscreen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void frame.current?.requestFullscreen().catch(() => {}); }}><Expand className="h-4 w-4" /></Button>
        </div>
      </div>
      <div ref={frame} className="relative h-[62svh] min-h-[360px] max-h-[800px] w-full overflow-hidden rounded-lg bg-background [&:fullscreen]:h-screen [&:fullscreen]:max-h-none">
        <canvas ref={canvas} className="block h-full w-full touch-none" aria-label="Destructible city"
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); look.current = { x: event.clientX, y: event.clientY }; }}
          onPointerMove={event => { if (!look.current) return; engine.current?.addLookDelta(event.clientX - look.current.x, event.clientY - look.current.y); look.current = { x: event.clientX, y: event.clientY }; }}
          onPointerUp={() => { look.current = null; }} onPointerCancel={() => { look.current = null; }} />
        {!hud && !error && <div className="absolute inset-0 flex items-center justify-center bg-background/80"><p className="animate-pulse">Building city…</p></div>}
        {error && <div className="absolute inset-0 flex items-center justify-center bg-background p-6 text-center"><p role="alert">Unable to start 3D graphics: {error}</p></div>}
        <Crosshair className="pointer-events-none absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 text-primary drop-shadow" />
        {paused && <div className="absolute inset-0 flex items-center justify-center bg-background/60"><Button onClick={togglePause}><Play className="mr-2 h-4 w-4" />Resume</Button></div>}
        {hud && <>
          <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-background/85 px-3 py-2 text-xs"><span className="font-semibold">{VEHICLES[hud.vehicle].name}</span><div>{hud.speedKmh} km/h</div></div>
          <svg viewBox="-140 -140 280 280" aria-label="City minimap" className="pointer-events-none absolute right-3 top-3 h-24 w-24 rounded-md bg-background/85 text-muted-foreground sm:h-32 sm:w-32">
            {[-88, -32, 32, 88].map(c => <g key={c} stroke="currentColor" strokeWidth="8" opacity="0.25"><path d={`M ${c} -130 V 130`} /><path d={`M -130 ${c} H 130`} /></g>)}
            {hud.intactBuildings.map((b, i) => <rect key={i} x={b.x - b.w / 2} y={b.z - b.d / 2} width={b.w} height={b.d} fill="currentColor" opacity={Math.max(0.15, b.intactRatio)} />)}
            <circle cx={hud.playerX} cy={hud.playerZ} r="6" className="fill-primary" />
          </svg>
        </>}
        <div className="absolute bottom-3 left-3 grid grid-cols-3 gap-1">
          {([{ action: 'left', Icon: ArrowLeft }, { action: 'forward', Icon: ArrowUp }, { action: 'right', Icon: ArrowRight }, { action: 'brake', Icon: Pause }, { action: 'backward', Icon: ArrowDown }] as const).map(({ action, Icon }) => <Button key={action} size="icon" variant="secondary" className="h-11 w-11 touch-none bg-background/85" aria-label={action} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold(action, true); }} onPointerUp={() => hold(action, false)} onPointerCancel={() => hold(action, false)}><Icon className="h-5 w-5" /></Button>)}
        </div>
        <Button className="absolute bottom-4 right-4 h-14 w-14 touch-none rounded-full" aria-label="Fire weapon" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hold('firing', true); }} onPointerUp={() => hold('firing', false)} onPointerCancel={() => hold('firing', false)}><Crosshair className="h-6 w-6" /></Button>
      </div>
      <div className="flex flex-wrap gap-1" aria-label="Weapons">{WEAPONS.map(w => <Button key={w.id} size="sm" variant={hud?.weapon === w.id ? 'default' : 'outline'} onClick={() => engine.current?.setWeapon(w.id)}>{w.shortName}</Button>)}</div>
      <div className="flex flex-wrap gap-1" aria-label="Vehicles">{(Object.keys(VEHICLES) as VehicleId[]).map(id => <Button key={id} size="sm" variant={hud?.vehicle === id ? 'secondary' : 'ghost'} onClick={() => engine.current?.setVehicle(id)}>{VEHICLES[id].name}</Button>)}</div>
    </div>
  );
};
export default CityWreck3D;
