import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface ExpressTrainHomeSceneProps {
  /** When false, gently lowers interactive hover hints while intro video overlays it */
  interactive: boolean;
  onPassengerWhisper?: (line: string) => void;
}

const HOME_IMAGE_URL =
  '/assets/aistudio/Gemini_Generated_Image_02ac3073b088c7a3_2c42c91b.jpeg';

const PASSENGER_WHISPERS = [
  "She doesn't stir. Only the steady rise and fall of her breathing.",
  "…don't leave me on this train…",
  'Rain drums against the vestibule glass. The carriage lamps dim.',
  'If the lights flicker three times… wake up.',
];

// Overscan factor so 2.5D mouse parallax & train sway never expose frame edges
const OVERSCAN = 1.045;

function screenToImageUv(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  imageAspect: number,
): { u: number; v: number } {
  const sx = (clientX - rect.left) / Math.max(1, rect.width);
  const sy = 1 - (clientY - rect.top) / Math.max(1, rect.height);
  const viewAspect = rect.width / Math.max(1, rect.height);

  let u = sx;
  let v = sy;
  if (viewAspect > imageAspect) {
    const scale = imageAspect / viewAspect;
    v = (sy - 0.5) * scale + 0.5;
  } else {
    const scale = viewAspect / imageAspect;
    u = (sx - 0.5) * scale + 0.5;
  }

  // Undo subtle overscan zoom around center
  u = (u - 0.5) / OVERSCAN + 0.5;
  v = (v - 0.5) / OVERSCAN + 0.5;
  return { u, v };
}

function isInsideSleepingPassenger(u: number, v: number): boolean {
  return u >= 0.245 && u <= 0.345 && v >= 0.265 && v <= 0.505;
}

export function ExpressTrainHomeScene({
  interactive,
  onPassengerWhisper,
}: ExpressTrainHomeSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const interactiveRef = useRef(interactive);
  const whisperCallbackRef = useRef(onPassengerWhisper);
  const whisperIdxRef = useRef(0);
  const imageAspectRef = useRef(16 / 9);
  const [hoveringPassenger, setHoveringPassenger] = useState(false);
  const [shaderReady, setShaderReady] = useState(false);

  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  useEffect(() => {
    whisperCallbackRef.current = onPassengerWhisper;
  }, [onPassengerWhisper]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Software-WebGL guard (reads GPU renderer string, never user-agent)
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    const initW = container.clientWidth || window.innerWidth;
    const initH = Math.max(1, container.clientHeight || window.innerHeight);
    renderer.setSize(initW, initH);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const uniforms = {
      uMap: { value: null as THREE.Texture | null },
      uTime: { value: 0 },
      uViewAspect: { value: initW / initH },
      uImageAspect: { value: 16 / 9 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uHoverPassenger: { value: 0 },
      uStirPulse: { value: 0 },
      uFlicker: { value: 1.0 },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uViewAspect;
        uniform float uImageAspect;
        uniform vec2 uMouse;
        uniform float uHoverPassenger;
        uniform float uStirPulse;
        uniform float uFlicker;

        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise1D(float x) {
          float i = floor(x);
          float f = fract(x);
          float u = f * f * (3.0 - 2.0 * f);
          return mix(hash21(vec2(i, 1.7)), hash21(vec2(i + 1.0, 1.7)), u);
        }

        // Smooth perspective trapezoid mask in image UV space
        float trapezoidMask(vec2 uv, float x0, float x1, float yBot0, float yBot1, float yTop0, float yTop1, float feather) {
          float tx = clamp((uv.x - x0) / max(0.0001, x1 - x0), 0.0, 1.0);
          float yBot = mix(yBot0, yBot1, tx);
          float yTop = mix(yTop0, yTop1, tx);
          float mx = smoothstep(x0 - feather, x0 + feather, uv.x) *
                     (1.0 - smoothstep(x1 - feather, x1 + feather, uv.x));
          float my = smoothstep(yBot - feather, yBot + feather, uv.y) *
                     (1.0 - smoothstep(yTop - feather, yTop + feather, uv.y));
          return mx * my;
        }

        // Multi-streak pouring rain + running droplets (wind-sheared by moving train)
        vec2 rainLayer(vec2 p, float t, float scale, float dirSign) {
          vec2 st = p * vec2(scale * 2.1, scale);
          // Diagonal wind shear pulling drops backward as train moves forward
          st.x += p.y * 1.45 * dirSign;
          st.y += t * 1.42;

          vec2 id = floor(st);
          vec2 gv = fract(st) - 0.5;

          float n = hash21(id);
          float speed = 0.7 + n * 0.85;
          float phase = t * speed + n * 6.2831;

          float xOff = (n - 0.5) * 0.62 + sin(gv.y * 10.0 + n * 14.0) * 0.05;
          float yOff = sin(phase) * 0.36;

          vec2 d = gv - vec2(xOff, yOff);
          d.y *= 0.42;
          float drop = smoothstep(0.115, 0.018, length(d));

          // Running wet streak trail behind each bead
          float trailSpan = smoothstep(yOff - 0.02, yOff + 0.48, gv.y) * smoothstep(0.50, 0.08, gv.y);
          float trail = smoothstep(0.055, 0.01, abs(gv.x - xOff)) * trailSpan * 0.62;

          // Fast pouring rain sheets (fine diagonal streaks)
          vec2 sheetUv = p * vec2(scale * 6.0, scale * 1.35);
          sheetUv.x += p.y * 3.2 * dirSign + t * 0.9 * dirSign;
          sheetUv.y += t * 6.2;
          vec2 sid = floor(sheetUv);
          vec2 sgv = fract(sheetUv) - 0.5;
          float sn = hash21(sid + 17.3);
          float streak = smoothstep(0.11, 0.01, abs(sgv.x - (sn - 0.5) * 0.55)) *
                         smoothstep(0.5, 0.0, abs(sgv.y)) * step(0.42, sn);

          float intensity = clamp(drop + trail * 0.85 + streak * 0.55, 0.0, 1.0);
          float refractAmt = drop * (gv.y - yOff) * 1.6 + streak * 0.15;
          return vec2(intensity, refractAmt);
        }

        // Passing dark pine forest silhouettes & occasional distant trackside lights outside the glass
        vec3 passingForestMotion(vec2 uv, float t, float sideSign) {
          // Scroll direction follows train perspective toward the viewer
          float flow = uv.x * 16.0 - t * 4.8 * sideSign;
          float canopyNear = noise1D(flow * 1.65 + 3.1);
          float canopyFar = noise1D(flow * 0.72 + 11.4);
          float treeWave = smoothstep(0.28, 0.78, canopyNear * 0.65 + canopyFar * 0.35);

          // Occasional distant passing station / signal light flash streaking across glass
          float lightSlot = fract(t * 0.19 + (sideSign > 0.0 ? 0.42 : 0.0));
          float flashEnvelope = exp(-pow((lightSlot - 0.5) * 14.0, 2.0));
          float streakPos = mix(-0.15, 1.15, lightSlot);
          float streakGlow = exp(-pow((uv.x - streakPos) * 7.0, 2.0)) * flashEnvelope;

          // Subtle cool twilight sky break between passing pines
          vec3 darkPine = vec3(-0.08, -0.07, -0.05) * treeWave;
          vec3 skyBreak = vec3(0.035, 0.068, 0.115) * (1.0 - treeWave) * smoothstep(0.32, 0.82, uv.y);
          vec3 signalGlint = vec3(0.26, 0.22, 0.15) * streakGlow * smoothstep(0.25, 0.72, uv.y);
          return darkPine + skyBreak + signalGlint;
        }

        void main() {
          // 1. Exact object-cover UV mapping + subtle 1.045x overscan
          vec2 uv = vUv;
          if (uViewAspect > uImageAspect) {
            float s = uImageAspect / uViewAspect;
            uv.y = (uv.y - 0.5) * s + 0.5;
          } else {
            float s = uViewAspect / uImageAspect;
            uv.x = (uv.x - 0.5) * s + 0.5;
          }
          uv = (uv - 0.5) / ${OVERSCAN.toFixed(3)} + 0.5;

          // 2. Smooth 2.5D corridor depth weight (vestibule frame closest, far bulkhead deepest)
          float centerDistX = abs(uv.x - 0.5) * 2.0;
          float foregroundArch = smoothstep(0.58, 0.92, centerDistX);
          float lowerForeground = smoothstep(0.60, 0.12, uv.y) * smoothstep(0.18, 0.55, centerDistX);
          float depthWeight = clamp(0.28 + foregroundArch * 0.55 + lowerForeground * 0.22, 0.28, 1.0);

          // Gentle rhythmic rail carriage sway + subtle rail-joint micro-jolt + damped mouse parallax
          float railJoint = sin(uTime * 2.45) * 0.00055 + pow(max(0.0, sin(uTime * 1.225)), 12.0) * 0.00085;
          vec2 trainSway = vec2(
            sin(uTime * 0.82) * 0.0038 + sin(uTime * 1.95) * 0.0009,
            sin(uTime * 1.64) * 0.0022 + railJoint
          );
          vec2 parallax = (uMouse * vec2(0.0115, 0.0068) + trainSway) * depthWeight;

          vec2 sampleUv = clamp(uv + parallax, 0.001, 0.999);

          // 3. Sleeping blonde passenger gentle breathing + subtle stir when clicked
          float breath = sin(uTime * 1.38);
          vec2 chestDelta = (sampleUv - vec2(0.294, 0.352)) / vec2(0.044, 0.068);
          float chestMask = exp(-dot(chestDelta, chestDelta) * 1.35);

          vec2 headDelta = (sampleUv - vec2(0.289, 0.446)) / vec2(0.031, 0.046);
          float headMask = exp(-dot(headDelta, headDelta) * 1.55);

          float stirWave = sin(uStirPulse * 12.566) * uStirPulse;
          // Negative UV Y offset gently lifts chest & shoulders upward on inhale
          sampleUv.y -= chestMask * breath * 0.0028;
          sampleUv.x += chestMask * (sampleUv.x - 0.294) * breath * -0.022;
          sampleUv.y -= headMask * (breath * 0.0012 - uStirPulse * 0.0018);
          sampleUv.x += headMask * stirWave * 0.0022;

          // 4. Perspective window masks (left & right vestibule + mid dining windows)
          float wForeL = trapezoidMask(sampleUv, 0.000, 0.091, 0.215, 0.278, 0.858, 0.786, 0.008);
          float wForeR = trapezoidMask(sampleUv, 0.909, 1.000, 0.278, 0.215, 0.786, 0.858, 0.008);
          float wMid1L = trapezoidMask(sampleUv, 0.197, 0.244, 0.345, 0.382, 0.692, 0.658, 0.007);
          float wMid1R = trapezoidMask(sampleUv, 0.756, 0.803, 0.382, 0.345, 0.658, 0.692, 0.007);
          float wMid2L = trapezoidMask(sampleUv, 0.312, 0.344, 0.435, 0.455, 0.638, 0.614, 0.006);
          float wMid2R = trapezoidMask(sampleUv, 0.656, 0.688, 0.455, 0.435, 0.614, 0.638, 0.006);

          float leftWin = clamp(wForeL + wMid1L * 0.85 + wMid2L * 0.6, 0.0, 1.0);
          float rightWin = clamp(wForeR + wMid1R * 0.85 + wMid2R * 0.6, 0.0, 1.0);
          float anyWin = clamp(leftWin + rightWin, 0.0, 1.0);

          // Rain layers (direction sheared backward on each side)
          float sideDir = sampleUv.x < 0.5 ? -1.0 : 1.0;
          vec2 r1 = rainLayer(sampleUv, uTime * 1.08, 12.5, sideDir);
          vec2 r2 = rainLayer(sampleUv + vec2(0.37, 0.19), uTime * 0.84, 21.0, sideDir);
          float rainAmount = clamp(r1.x * 0.82 + r2.x * 0.55, 0.0, 1.0) * anyWin;
          float rainRefract = (r1.y * 0.0042 + r2.y * 0.0022) * anyWin;

          // Sample actual photorealistic image (with subtle droplet refraction on window panes)
          vec2 finalUv = clamp(sampleUv + vec2(rainRefract * 0.65, rainRefract), 0.001, 0.999);
          vec3 col = texture2D(uMap, finalUv).rgb;

          // Protect bright reflected table-lamp shades & brass trims inside windows while animating the dark glass/sky
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          float exteriorGlassMask = anyWin * (1.0 - smoothstep(0.42, 0.72, luma));

          // 5. Add rushing forest silhouettes & passing twilight/signal light streaks behind the glass
          if (anyWin > 0.001) {
            vec3 forestDelta = passingForestMotion(sampleUv, uTime, sideDir);
            col += forestDelta * exteriorGlassMask * 0.82;

            // Pouring rain specular glints (cool blue-silver with a touch of warm carriage reflection)
            vec3 rainColor = mix(vec3(0.46, 0.62, 0.78), vec3(0.82, 0.74, 0.58), 0.28);
            col = mix(col, col + rainColor * 0.55, rainAmount * (0.45 + 0.55 * exteriorGlassMask));
          }

          // 6. Warm incandescent lamp breathing & occasional subtle horror flicker
          float lampGlow =
            exp(-length((sampleUv - vec2(0.500, 0.845)) / vec2(0.08, 0.07)) * 2.2) +
            exp(-length((sampleUv - vec2(0.500, 0.735)) / vec2(0.055, 0.05)) * 2.4) * 0.85 +
            exp(-length((sampleUv - vec2(0.500, 0.680)) / vec2(0.04, 0.035)) * 2.5) * 0.65 +
            exp(-length((sampleUv - vec2(0.224, 0.398)) / vec2(0.055, 0.07)) * 2.3) * 0.85 +
            exp(-length((sampleUv - vec2(0.776, 0.398)) / vec2(0.055, 0.07)) * 2.3) * 0.85 +
            exp(-length((sampleUv - vec2(0.338, 0.460)) / vec2(0.035, 0.045)) * 2.4) * 0.55 +
            exp(-length((sampleUv - vec2(0.662, 0.460)) / vec2(0.035, 0.045)) * 2.4) * 0.55;

          float ambientFlicker = mix(0.80, 1.0, uFlicker);
          col *= ambientFlicker;
          float lampPulse = (0.97 + sin(uTime * 3.1) * 0.03) * uFlicker;
          col += vec3(0.095, 0.062, 0.024) * lampGlow * (lampPulse - 0.82);

          // Gentle warm rim highlight when hovering the sleeping passenger
          float passengerGlow = clamp(chestMask + headMask, 0.0, 1.0) * uHoverPassenger;
          col += vec3(0.06, 0.044, 0.022) * passengerGlow;

          // Subtle cinematic edge vignette matching the dining car mood
          vec2 vigPos = vUv - 0.5;
          float vig = 1.0 - dot(vigPos, vigPos) * 0.28;
          col *= clamp(vig, 0.76, 1.0);

          gl_FragColor = vec4(max(col, 0.0), 1.0);
          #include <colorspace_fragment>
        }
      `,
    });

    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(quadGeo, material);
    scene.add(quad);

    let disposed = false;
    let loadedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.load(
      HOME_IMAGE_URL,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        const img = tex.image as HTMLImageElement | undefined;
        if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
          const aspect = img.naturalWidth / img.naturalHeight;
          imageAspectRef.current = aspect;
          uniforms.uImageAspect.value = aspect;
        }
        loadedTex = tex;
        uniforms.uMap.value = tex;
        setShaderReady(true);
      },
      undefined,
      () => {
        // Fallback img behind canvas remains visible if WebGL texture fails
      },
    );

    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let isHovered = false;
    let smoothHover = 0;
    let stirPulse = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      targetMouseX = Math.max(-1, Math.min(1, nx));
      targetMouseY = Math.max(-1, Math.min(1, ny));

      if (!interactiveRef.current) {
        if (isHovered) {
          isHovered = false;
          setHoveringPassenger(false);
        }
        return;
      }

      const { u, v } = screenToImageUv(
        e.clientX,
        e.clientY,
        rect,
        imageAspectRef.current,
      );
      const nextHover = isInsideSleepingPassenger(u, v);
      if (nextHover !== isHovered) {
        isHovered = nextHover;
        setHoveringPassenger(nextHover);
      }
    };

    const onClick = (e: MouseEvent) => {
      if (!interactiveRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const { u, v } = screenToImageUv(
        e.clientX,
        e.clientY,
        rect,
        imageAspectRef.current,
      );
      if (isInsideSleepingPassenger(u, v)) {
        stirPulse = 1.0;
        const msg =
          PASSENGER_WHISPERS[whisperIdxRef.current % PASSENGER_WHISPERS.length];
        whisperIdxRef.current += 1;
        whisperCallbackRef.current?.(msg);
      }
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      uniforms.uViewAspect.value = w / h;
      renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl.flush();
          const poll = () => {
            if (disposed) {
              gl.deleteSync(sync);
              return;
            }
            if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) {
              gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            } else {
              frameId = window.setTimeout(poll, 25);
            }
          };
          frameId = window.setTimeout(poll, 15);
          return;
        }
      }
      frameId = window.setTimeout(cb, 80);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      smoothMouseX = THREE.MathUtils.damp(smoothMouseX, targetMouseX, 3.8, dt);
      smoothMouseY = THREE.MathUtils.damp(smoothMouseY, targetMouseY, 3.8, dt);
      smoothHover = THREE.MathUtils.damp(smoothHover, isHovered ? 1 : 0, 5.5, dt);
      stirPulse = Math.max(0, stirPulse - dt * 0.85);

      // Subtle atmospheric voltage dip (single & occasional double flicker)
      const cycle = elapsed % 9.4;
      let flicker = 1.0;
      if (cycle > 4.25 && cycle < 4.41) flicker = 0.42;
      else if (cycle > 7.9 && cycle < 8.02) flicker = 0.35;
      else if (cycle > 8.14 && cycle < 8.25) flicker = 0.52;

      uniforms.uTime.value = elapsed;
      uniforms.uMouse.value.set(smoothMouseX, smoothMouseY);
      uniforms.uHoverPassenger.value = smoothHover;
      uniforms.uStirPulse.value = stirPulse;
      uniforms.uFlicker.value = flicker;

      if (loadedTex) {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      quadGeo.dispose();
      material.dispose();
      loadedTex?.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 h-full w-full bg-[#0b0907] ${
        hoveringPassenger && interactive ? 'cursor-pointer' : 'cursor-default'
      }`}
      aria-label="Express Train Dining Car Live Home Screen"
    >
      {/* Instant photorealistic backdrop so there is 0ms of blank frame before WebGL texture upload */}
      <img
        src={HOME_IMAGE_URL}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      {/* Living WebGL shader canvas animating rain, train motion, breathing, lamp flicker & 2.5D parallax */}
      <div
        ref={containerRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${
          shaderReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
