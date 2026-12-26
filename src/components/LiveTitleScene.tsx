import { useEffect, useRef } from 'react';
import * as THREE from 'three';

type Props = { onBegin: () => void };

function material(color: number, roughness = 0.72, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(parent: THREE.Group, size: [number, number, number], position: [number, number, number], mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makePassenger(parent: THREE.Group, x: number, z: number, hair: number, coat: number, sleeping: boolean) {
  const person = new THREE.Group();
  person.position.set(x, 0, z);
  parent.add(person);
  const skin = material(0xe5b99b);
  const clothes = material(coat);
  const hairMat = material(hair, 0.88);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.55, 5, 10), clothes);
  torso.position.set(0, 1.0, 0);
  torso.rotation.z = sleeping ? 0.1 : -0.08;
  person.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), skin);
  head.position.set(sleeping ? 0.12 : 0, sleeping ? 1.49 : 1.62, sleeping ? 0.04 : 0);
  head.scale.set(1, 1.08, 0.94);
  person.add(head);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.198, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.63), hairMat);
  hairCap.position.copy(head.position);
  hairCap.position.y += 0.035;
  person.add(hairCap);
  const hairBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.36, 4, 8), hairMat);
  hairBack.position.set(sleeping ? 0.26 : 0.02, sleeping ? 1.27 : 1.42, -0.09);
  hairBack.rotation.z = sleeping ? -0.45 : 0.05;
  person.add(hairBack);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.39, 4, 8), clothes);
    arm.position.set(side * 0.26, 1.0, 0.02);
    arm.rotation.z = side * (sleeping ? 0.8 : 0.25);
    person.add(arm);
  }
  if (sleeping) {
    person.rotation.z = -0.035;
  }
  return person;
}

function buildCarriage(scene: THREE.Scene) {
  const root = new THREE.Group();
  scene.add(root);
  const walnut = material(0x382116);
  const walnutLight = material(0x573522);
  const green = material(0x173c32);
  const brass = material(0xb58a45, 0.32, 0.72);
  const carpet = material(0x241b19);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x233744, roughness: 0.16, metalness: 0.12, transmission: 0.08 });
  const ceiling = material(0x211b19);
  box(root, [12, 0.18, 5.6], [0, 0, 0], carpet);
  box(root, [12, 0.18, 5.6], [0, 3.65, 0], ceiling);
  box(root, [12, 3.65, 0.18], [0, 1.82, -2.72], walnut);
  box(root, [12, 3.65, 0.18], [0, 1.82, 2.72], walnut);
  for (let x = -4.6; x <= 4.61; x += 2.3) {
    for (const side of [-1, 1]) {
      const z = side * 2.615;
      box(root, [1.75, 1.55, 0.06], [x, 2.15, z], brass);
      box(root, [1.62, 1.42, 0.035], [x, 2.15, z + side * 0.045], glass);
      box(root, [0.045, 1.42, 0.06], [x, 2.15, z + side * 0.08], brass);
      box(root, [1.62, 0.045, 0.06], [x, 2.15, z + side * 0.08], brass);
      box(root, [1.8, 0.16, 0.22], [x, 1.32, side * 2.48], walnutLight);
      box(root, [1.8, 0.12, 0.22], [x, 2.96, side * 2.48], walnutLight);
    }
  }
  for (let x = -5.5; x <= 5.5; x += 1.1) {
    box(root, [0.045, 3.45, 0.08], [x, 1.82, -2.58], walnutLight);
    box(root, [0.045, 3.45, 0.08], [x, 1.82, 2.58], walnutLight);
  }
  // Deep-green booth seating and small brass-edged dining tables.
  for (const x of [-3.5, -0.2, 3.1]) {
    for (const z of [-1.8, 1.8]) {
      box(root, [2.35, 0.24, 0.9], [x, 0.65, z], green);
      box(root, [2.35, 0.95, 0.22], [x, 1.08, z + (z < 0 ? -0.36 : 0.36)], green);
      box(root, [1.35, 0.08, 0.7], [x, 1.18, z * 0.43], walnutLight);
      box(root, [1.42, 0.035, 0.76], [x, 1.23, z * 0.43], brass);
      box(root, [1.34, 0.045, 0.68], [x, 1.26, z * 0.43], walnut);
    }
  }
  // Brass ceiling ribs and warm pendant lamps.
  for (let x = -5.2; x <= 5.21; x += 2.6) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.55, 0.08), brass);
    rib.position.set(x, 1.82, 0);
    root.add(rib);
    const lamp = new THREE.Group();
    lamp.position.set(x, 3.28, 0);
    root.add(lamp);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.18, 16), brass);
    lamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd28b }));
    bulb.position.y = -0.18;
    lamp.add(bulb);
    const light = new THREE.PointLight(0xffc77c, 3.2, 7, 1.6);
    light.position.set(x, 3.05, 0);
    root.add(light);
    (light as any).userData.baseIntensity = 3.2;
  }
  // Small table vase and glassware.
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.25, 12), brass);
  vase.position.set(-0.2, 1.42, -0.2);
  root.add(vase);
  const flower = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), material(0x8c3440));
  flower.position.set(-0.2, 1.62, -0.2);
  root.add(flower);

  // Blonde passenger asleep in the booth; red-haired woman is beside her, leaning in.
  const blonde = makePassenger(root, -3.45, -1.55, 0xc99a42, 0x273e3a, true);
  blonde.position.y = 0.03;
  const redhead = makePassenger(root, -2.0, -1.45, 0x8f3e27, 0x552b2b, false);
  redhead.rotation.z = -0.12;
  redhead.position.y = 0.02;
  redhead.userData.isRedhead = true;

  // Exterior forest layers beyond both sides of the windows.
  const forest = new THREE.Group();
  scene.add(forest);
  const trunkMat = material(0x101b1d);
  const leafMat = material(0x142522);
  for (let i = 0; i < 48; i++) {
    const x = -30 + i * 1.35;
    for (const side of [-1, 1]) {
      const z = side * 8.5;
      const h = 3.5 + (i * 17 % 9) * 0.48;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, h, 5), trunkMat);
      trunk.position.set(x, h / 2, z);
      forest.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.85 + (i % 3) * 0.18, h * 0.72, 6), leafMat);
      crown.position.set(x, h * 0.72, z);
      forest.add(crown);
    }
  }

  // Rain streaks on the glass: subtle translucent moving drops, layered in front of windows.
  const rain = new THREE.Group();
  scene.add(rain);
  const rainMat = new THREE.MeshBasicMaterial({ color: 0xb7d4e2, transparent: true, opacity: 0.35 });
  for (let i = 0; i < 170; i++) {
    const drop = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16 + (i % 5) * 0.035, 0.008), rainMat);
    const side = i % 2 === 0 ? -1 : 1;
    drop.position.set(-5.7 + (i % 23) * 0.5, 0.65 + ((i * 13) % 27) * 0.105, side * 2.57);
    rain.add(drop);
    drop.userData.speed = 0.4 + (i % 7) * 0.12;
    drop.userData.side = side;
  }
  return { root, forest, rain, blonde, redhead };
}

export function LiveTitleScene({ onBegin }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080d12);
    scene.fog = new THREE.Fog(0x080d12, 15, 46);
    const camera = new THREE.PerspectiveCamera(48, (host.clientWidth || 1) / (host.clientHeight || 1), 0.1, 100);
    camera.position.set(7.6, 4.25, 9.2);
    camera.lookAt(-0.4, 1.25, 0);

    const hemi = new THREE.HemisphereLight(0x9ab4c7, 0x211713, 1.2);
    scene.add(hemi);
    const moon = new THREE.DirectionalLight(0x9bb5d2, 1.35);
    moon.position.set(-5, 9, 6);
    moon.castShadow = true;
    scene.add(moon);
    const built = buildCarriage(scene);
    const clock = new THREE.Clock();
    let frame = 0;
    let raf = 0;
    let width = host.clientWidth || window.innerWidth;
    let height = host.clientHeight || window.innerHeight;
    const resize = () => {
      width = host.clientWidth || window.innerWidth;
      height = host.clientHeight || window.innerHeight;
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    };
    window.addEventListener('resize', resize);
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      camera.position.x = 7.6 + Math.sin(t * 0.16) * 0.28;
      camera.position.y = 4.25 + Math.sin(t * 0.22) * 0.08;
      camera.position.z = 9.2 + Math.cos(t * 0.13) * 0.18;
      camera.lookAt(-0.4 + Math.sin(t * 0.11) * 0.18, 1.25, 0);
      built.forest.position.x = (t * 2.2) % 1.35;
      built.rain.children.forEach((drop) => {
        drop.position.y -= (drop.userData.speed as number) * 0.016;
        if (drop.position.y < 0.55) drop.position.y = 3.1;
      });
      const breath = 1 + Math.sin(t * 1.45) * 0.012;
      built.blonde.scale.y = breath;
      built.redhead.rotation.z = -0.12 + Math.sin(t * 0.7) * 0.018;
      built.root.children.forEach((obj) => {
        if (obj instanceof THREE.PointLight) {
          const base = (obj.userData.baseIntensity as number) || 3.2;
          obj.intensity = base * (0.97 + Math.sin(t * 4.2 + obj.position.x) * 0.025);
        }
      });
      renderer.render(scene, camera);
      frame++;
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#080d12] text-white">
      <div ref={hostRef} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#05080c]/95 via-[#05080c]/45 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05080c]/85 via-transparent to-[#05080c]/20" />
      <section className="absolute left-[7vw] top-[16vh] z-10 max-w-xl">
        <div className="mb-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.42em] text-amber-200/75">
          <span className="h-px w-10 bg-amber-300/70" /> An Interactive Horror Experience
        </div>
        <h1 className="font-serif text-6xl font-semibold tracking-[0.12em] text-[#f4e8d1] drop-shadow-[0_5px_24px_rgba(0,0,0,0.85)] md:text-8xl">THE LAST<br />EXPRESS</h1>
        <p className="mt-5 max-w-sm text-sm leading-7 text-zinc-200/80 md:text-base">
          One passenger was left behind. The train never came back.
        </p>
        <button onClick={onBegin} className="pointer-events-auto mt-9 border border-amber-200/65 bg-[#24190f]/75 px-8 py-3 text-xs font-semibold uppercase tracking-[0.3em] text-amber-100 shadow-[0_0_32px_rgba(207,158,82,0.18)] transition hover:bg-amber-200 hover:text-[#17100b]">
          Begin Journey
        </button>
        <p className="mt-4 text-[10px] uppercase tracking-[0.22em] text-zinc-400/75">WASD to move · Mouse to look · Explore the five carriages</p>
      </section>
      <div className="absolute bottom-6 right-7 z-10 text-[9px] uppercase tracking-[0.3em] text-amber-100/45">Rain outside · No safe way back</div>
    </main>
  );
}
