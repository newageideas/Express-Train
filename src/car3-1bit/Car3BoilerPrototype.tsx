import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Car3ProceduralAudio } from './car3Audio';
import {
  Car3BayerRenderer,
  getPaletteCss,
  hitTestCar3Canvas,
  type InteractiveZoneId,
} from './car3Renderer';
import {
  FIXED_SIM_DT,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  createInitialCar3State,
  stepState,
  type Car3SimState,
  type SimulationInput,
  type ValveId,
} from './car3Simulation';

interface Car3BoilerPrototypeProps {
  onSwitchTo3D?: () => void;
}

export function Car3BoilerPrototype({ onSwitchTo3D }: Car3BoilerPrototypeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<Car3SimState>(createInitialCar3State());
  const rendererRef = useRef<Car3BayerRenderer | null>(null);
  const audioRef = useRef<Car3ProceduralAudio | null>(null);
  const pendingInputRef = useRef<SimulationInput>({});
  const hoveredZoneRef = useRef<InteractiveZoneId | null>(null);
  const draggingThrottleRef = useRef(false);

  // Synced lightweight UI mirror for the bottom 1-bit control bar
  const [uiSnap, setUiSnap] = useState(() => ({
    valves: stateRef.current.valves,
    emergencyBleed: stateRef.current.emergencyBleed,
    throttle: stateRef.current.throttle,
    palette: stateRef.current.palette,
    showDebug: stateRef.current.showDebug,
    muted: false,
    audioActive: false,
    hovered: null as InteractiveZoneId | null,
  }));

  const syncUiFromState = useCallback(() => {
    const s = stateRef.current;
    setUiSnap((prev) => ({
      ...prev,
      valves: s.valves,
      emergencyBleed: s.emergencyBleed,
      throttle: s.throttle,
      palette: s.palette,
      showDebug: s.showDebug,
      hovered: hoveredZoneRef.current,
    }));
  }, []);

  const ensureAudioStarted = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.start();
    setUiSnap((prev) => (prev.audioActive ? prev : { ...prev, audioActive: true }));
  }, []);

  const queueInput = useCallback(
    (patch: SimulationInput) => {
      ensureAudioStarted();
      pendingInputRef.current = {
        ...pendingInputRef.current,
        ...patch,
        throttleDelta:
          (pendingInputRef.current.throttleDelta ?? 0) + (patch.throttleDelta ?? 0),
      };
    },
    [ensureAudioStarted],
  );

  // Fixed-timestep deterministic simulation loop + 1-bit Bayer framebuffer render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const renderer = new Car3BayerRenderer();
    rendererRef.current = renderer;

    const audio = new Car3ProceduralAudio();
    audioRef.current = audio;

    let rafId = 0;
    let lastNow = performance.now();
    let accum = 0;
    let uiTimer = 0;

    // Immediate first frame
    renderer.render(ctx, stateRef.current, hoveredZoneRef.current);

    const frame = (now: number) => {
      const rawDt = Math.min(0.1, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      accum += rawDt;
      uiTimer += rawDt;

      let stepped = false;
      while (accum >= FIXED_SIM_DT) {
        const input = pendingInputRef.current;
        pendingInputRef.current = {};
        stateRef.current = stepState(stateRef.current, FIXED_SIM_DT, input);
        accum -= FIXED_SIM_DT;
        stepped = true;
      }

      if (stepped) {
        audio.syncFromState(stateRef.current);
      }

      renderer.render(ctx, stateRef.current, hoveredZoneRef.current);

      if (uiTimer >= 0.1) {
        uiTimer = 0;
        syncUiFromState();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      audio.dispose();
      audioRef.current = null;
      rendererRef.current = null;
    };
  }, [syncUiFromState]);

  // Keyboard controls: 1/2/3 valves, Space/B emergency bleed, W/S/Arrows throttle, D debug, C palette, M mute, R reset
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Digit1') {
        queueInput({ toggleValve: 'V1_MAIN' });
      } else if (e.code === 'Digit2') {
        queueInput({ toggleValve: 'V2_BLEED' });
      } else if (e.code === 'Digit3') {
        queueInput({ toggleValve: 'V3_AUX' });
      } else if (e.code === 'Space' || e.code === 'KeyB') {
        e.preventDefault();
        queueInput({ toggleEmergencyBleed: true });
      } else if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        queueInput({ throttleDelta: 1 });
      } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        e.preventDefault();
        queueInput({ throttleDelta: -1 });
      } else if (e.code === 'KeyD') {
        queueInput({ toggleDebug: true });
      } else if (e.code === 'KeyC') {
        queueInput({ cyclePalette: true });
      } else if (e.code === 'KeyR') {
        queueInput({ reset: true });
      } else if (e.code === 'KeyM') {
        ensureAudioStarted();
        const audio = audioRef.current;
        if (audio) {
          const nextMuted = !audio.isMuted();
          audio.setMuted(nextMuted);
          setUiSnap((prev) => ({ ...prev, muted: nextMuted }));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ensureAudioStarted, queueInput]);

  // Convert DOM pointer position into integer 480x270 virtual canvas pixel coords
  const getVirtualCoords = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { vx: -1, vy: -1 };
    const rect = canvas.getBoundingClientRect();
    const vx = Math.floor(((e.clientX - rect.left) / Math.max(1, rect.width)) * VIRTUAL_WIDTH);
    const vy = Math.floor(((e.clientY - rect.top) / Math.max(1, rect.height)) * VIRTUAL_HEIGHT);
    return { vx, vy };
  };

  const applyThrottleAtY = (vy: number) => {
    // Throttle slot spans y = 193 (100%) down to y = 233 (0%)
    const frac = Math.max(0, Math.min(1, (233 - vy) / 40));
    const snapped = Math.round(frac * 8) / 8;
    queueInput({ setThrottle: snapped });
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    ensureAudioStarted();
    const { vx, vy } = getVirtualCoords(e);
    const hit = hitTestCar3Canvas(vx, vy);
    if (!hit) return;

    if (hit.id === 'V1_MAIN' || hit.id === 'V2_BLEED' || hit.id === 'V3_AUX') {
      queueInput({ toggleValve: hit.id });
    } else if (hit.id === 'BLEED_LEVER') {
      queueInput({ toggleEmergencyBleed: true });
    } else if (hit.id === 'THROTTLE') {
      draggingThrottleRef.current = true;
      applyThrottleAtY(vy);
    }
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const { vx, vy } = getVirtualCoords(e);
    const hit = hitTestCar3Canvas(vx, vy);
    const nextHover = hit ? hit.id : null;
    if (hoveredZoneRef.current !== nextHover) {
      hoveredZoneRef.current = nextHover;
      setUiSnap((prev) => ({ ...prev, hovered: nextHover }));
    }
    if (draggingThrottleRef.current) {
      applyThrottleAtY(vy);
    }
  };

  const handleCanvasPointerUp = () => {
    draggingThrottleRef.current = false;
  };

  const handleToggleMute = () => {
    ensureAudioStarted();
    const audio = audioRef.current;
    if (!audio) return;
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    setUiSnap((prev) => ({ ...prev, muted: nextMuted }));
  };

  const palCss = getPaletteCss(uiSnap.palette);

  const btnStyle = (active: boolean) => ({
    backgroundColor: active ? palCss.onCss : palCss.offCss,
    color: active ? palCss.offCss : palCss.onCss,
    borderColor: palCss.onCss,
  });

  const valveButtons: { id: ValveId; keyNum: string; label: string }[] = [
    { id: 'V1_MAIN', keyNum: '1', label: 'V1 Main' },
    { id: 'V2_BLEED', keyNum: '2', label: 'V2 Bleed' },
    { id: 'V3_AUX', keyNum: '3', label: 'V3 Aux' },
  ];

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden select-none font-mono"
      style={{ backgroundColor: palCss.offCss, color: palCss.onCss }}
    >
      {/* Full-Viewport Pixel-Snapped 1-Bit Canvas Stage */}
      <main className="relative flex min-h-0 flex-1 items-center justify-center p-2">
        <canvas
          ref={canvasRef}
          width={VIRTUAL_WIDTH}
          height={VIRTUAL_HEIGHT}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerLeave={() => {
            draggingThrottleRef.current = false;
            hoveredZoneRef.current = null;
          }}
          className={`pixelated-canvas max-h-full max-w-full aspect-[16/9] border ${
            uiSnap.hovered ? 'cursor-pointer' : 'cursor-crosshair'
          }`}
          style={{
            borderColor: palCss.onCss,
            width: 'min(100%, calc((100vh - 64px) * 16 / 9))',
            height: 'auto',
          }}
        />
      </main>

      {/* Strict 1-Bit Interactive Control Bar (zero gradients, zero blur, zero pills) */}
      <footer
        className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2 text-[11px] leading-none"
        style={{ borderColor: palCss.onCss, backgroundColor: palCss.offCss }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {valveButtons.map((vb) => {
            const pos = uiSnap.valves[vb.id];
            return (
              <button
                key={vb.id}
                type="button"
                onClick={() => queueInput({ toggleValve: vb.id })}
                className="cursor-pointer whitespace-nowrap border px-2.5 py-1.5 uppercase tracking-wide"
                style={btnStyle(pos === 'OPEN')}
              >
                [{vb.keyNum}] {vb.label}: {pos}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => queueInput({ toggleEmergencyBleed: true })}
            className="cursor-pointer whitespace-nowrap border px-2.5 py-1.5 uppercase tracking-wide"
            style={btnStyle(uiSnap.emergencyBleed)}
          >
            [Space] Bleed: {uiSnap.emergencyBleed ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => queueInput({ throttleDelta: -1 })}
            className="cursor-pointer whitespace-nowrap border px-2 py-1.5 uppercase"
            style={btnStyle(false)}
          >
            [S] Thr -
          </button>
          <button
            type="button"
            onClick={() => queueInput({ throttleDelta: 1 })}
            className="cursor-pointer whitespace-nowrap border px-2 py-1.5 uppercase"
            style={btnStyle(false)}
          >
            [W] Thr + ({Math.round(uiSnap.throttle * 100)}%)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => queueInput({ cyclePalette: true })}
            className="cursor-pointer whitespace-nowrap border px-2 py-1.5 uppercase"
            style={btnStyle(false)}
          >
            [C] {uiSnap.palette}
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            className="cursor-pointer whitespace-nowrap border px-2 py-1.5 uppercase"
            style={btnStyle(uiSnap.audioActive && !uiSnap.muted)}
          >
            [M] Audio: {!uiSnap.audioActive ? 'OFF' : uiSnap.muted ? 'MUTE' : 'ON'}
          </button>
          <button
            type="button"
            onClick={() => queueInput({ toggleDebug: true })}
            className="cursor-pointer whitespace-nowrap border px-2 py-1.5 uppercase"
            style={btnStyle(uiSnap.showDebug)}
          >
            [D] Debug
          </button>
          <button
            type="button"
            onClick={() => queueInput({ reset: true })}
            className="cursor-pointer whitespace-nowrap border px-2 py-1.5 uppercase"
            style={btnStyle(false)}
          >
            [R] Reset
          </button>
          {onSwitchTo3D && (
            <button
              type="button"
              onClick={onSwitchTo3D}
              className="cursor-pointer whitespace-nowrap border px-2 py-1.5 uppercase"
              style={btnStyle(false)}
            >
              5-Car 3D
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
