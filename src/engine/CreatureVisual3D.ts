import * as THREE from 'three';
import type { CreatureState } from './CreatureAI';

/**
 * Procedural 3D Survivor-Horror Entity Visual Rig ("The Conductor's Shadow").
 * - Zero per-frame allocations (reuses transforms & materials cleanly).
 * - Articulated elongated silhouette, hunched shoulders, swaying coat-hem, pale specular eye pinpoints.
 * - Full resource disposal on teardown.
 */
export class CreatureVisual3D {
  public readonly group = new THREE.Group();
  private readonly torso: THREE.Group;
  private readonly head: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly eyeMat: THREE.MeshStandardMaterial;
  private readonly auraLight: THREE.PointLight;
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private animPhase = 0;

  constructor() {
    this.group.name = 'nightline_creature_rig';
    this.group.visible = false;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d11,
      roughness: 0.88,
      metalness: 0.12,
    });
    const coatMat = new THREE.MeshStandardMaterial({
      color: 0x12151c,
      roughness: 0.92,
      metalness: 0.08,
    });
    const paleSkinMat = new THREE.MeshStandardMaterial({
      color: 0x7b818c,
      roughness: 0.72,
      metalness: 0.06,
    });
    this.eyeMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0x93c5fd,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    this.mats.push(bodyMat, coatMat, paleSkinMat, this.eyeMat);

    // Subtle eerie cold aura (tight 3.2m radius so it never washes out rooms)
    this.auraLight = new THREE.PointLight(0x8bb6d9, 0.35, 3.2, 2.0);
    this.auraLight.position.set(0, 1.75, 0);
    this.group.add(this.auraLight);

    // Legs (tall, gaunt)
    const legGeo = new THREE.CylinderGeometry(0.055, 0.042, 0.96, 8);
    this.geos.push(legGeo);

    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(0, 0.96, -0.14);
    const lLegMesh = new THREE.Mesh(legGeo, bodyMat);
    lLegMesh.position.y = -0.48;
    this.leftLeg.add(lLegMesh);
    this.group.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0, 0.96, 0.14);
    const rLegMesh = new THREE.Mesh(legGeo, bodyMat);
    rLegMesh.position.y = -0.48;
    this.rightLeg.add(rLegMesh);
    this.group.add(this.rightLeg);

    // Hunched elongated torso & tattered conductor overcoat
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.96, 0);
    this.group.add(this.torso);

    const chestGeo = new THREE.CylinderGeometry(0.22, 0.15, 0.78, 10);
    const coatGeo = new THREE.ConeGeometry(0.32, 0.85, 10, 1, true);
    const shoulderGeo = new THREE.BoxGeometry(0.22, 0.16, 0.56);
    this.geos.push(chestGeo, coatGeo, shoulderGeo);

    const chestMesh = new THREE.Mesh(chestGeo, coatMat);
    chestMesh.position.set(0.04, 0.42, 0);
    this.torso.add(chestMesh);

    const coatMesh = new THREE.Mesh(coatGeo, coatMat);
    coatMesh.position.set(0.0, 0.1, 0);
    this.torso.add(coatMesh);

    const shoulderMesh = new THREE.Mesh(shoulderGeo, coatMat);
    shoulderMesh.position.set(0.06, 0.78, 0);
    this.torso.add(shoulderMesh);

    // Elongated arms (forward reach when stalking/attacking)
    const armGeo = new THREE.CylinderGeometry(0.042, 0.028, 0.94, 8);
    const handGeo = new THREE.ConeGeometry(0.04, 0.18, 6);
    this.geos.push(armGeo, handGeo);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(0.06, 0.76, -0.29);
    const lArmMesh = new THREE.Mesh(armGeo, bodyMat);
    lArmMesh.position.y = -0.44;
    const lHand = new THREE.Mesh(handGeo, paleSkinMat);
    lHand.position.y = -0.95;
    lHand.rotation.x = Math.PI;
    this.leftArm.add(lArmMesh, lHand);
    this.torso.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.06, 0.76, 0.29);
    const rArmMesh = new THREE.Mesh(armGeo, bodyMat);
    rArmMesh.position.y = -0.44;
    const rHand = new THREE.Mesh(handGeo, paleSkinMat);
    rHand.position.y = -0.95;
    rHand.rotation.x = Math.PI;
    this.rightArm.add(rArmMesh, rHand);
    this.torso.add(this.rightArm);

    // Head with slight unnatural tilt + vintage conductor cap silhouette + pale pinpoint eyes
    this.head = new THREE.Group();
    this.head.position.set(0.14, 0.92, 0);
    this.torso.add(this.head);

    const skullGeo = new THREE.SphereGeometry(0.135, 10, 10);
    skullGeo.scale(0.95, 1.24, 0.88);
    const capBrimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.025, 12);
    const capCrownGeo = new THREE.CylinderGeometry(0.15, 0.13, 0.09, 12);
    const eyeGeo = new THREE.SphereGeometry(0.015, 6, 6);
    this.geos.push(skullGeo, capBrimGeo, capCrownGeo, eyeGeo);

    const skull = new THREE.Mesh(skullGeo, paleSkinMat);
    this.head.add(skull);

    const brim = new THREE.Mesh(capBrimGeo, bodyMat);
    brim.position.set(0.03, 0.11, 0);
    this.head.add(brim);

    const crown = new THREE.Mesh(capCrownGeo, coatMat);
    crown.position.set(0.0, 0.16, 0);
    this.head.add(crown);

    // Eyes face +X (local forward)
    const eyeL = new THREE.Mesh(eyeGeo, this.eyeMat);
    eyeL.position.set(0.115, 0.02, -0.044);
    const eyeR = new THREE.Mesh(eyeGeo, this.eyeMat);
    eyeR.position.set(0.115, 0.02, 0.044);
    this.head.add(eyeL, eyeR);
  }

  public sync(
    creature: CreatureState,
    activeCarId: string,
    dt: number,
    simTime: number,
  ): void {
    const visibleInCar =
      creature.carId === activeCarId &&
      creature.aiState !== 'DORMANT' &&
      !creature.crossingToCar;

    this.group.visible = visibleInCar;
    if (!visibleInCar) return;

    this.group.position.set(creature.x, 0, creature.z);
    // Creature local forward is +X; yaw = atan2(dz, dx) -> rotation.y = -yaw
    this.group.rotation.y = -creature.yaw;

    this.animPhase += dt * (1.8 + creature.speed * 2.5);
    const strideAmp = Math.min(0.68, creature.speed * 0.22);
    const swing = Math.sin(this.animPhase) * strideAmp;

    // Articulated stride
    this.leftLeg.rotation.z = swing;
    this.rightLeg.rotation.z = -swing;

    // Posture changes meaningfully by AI state so the player can READ the creature's intent!
    const isHunting = creature.aiState === 'HUNTING';
    const isAttacking = creature.aiState === 'ATTACKING';
    const isListening = creature.aiState === 'LISTENING';
    const isSearching = creature.aiState === 'SEARCHING';
    const isBlinded = creature.flashStunTimer > 0;
    const flashHeat = Math.max(creature.flashExposure, isBlinded ? 1 : 0);

    const hunch = isBlinded
      ? 0.28 + Math.sin(simTime * 28) * 0.08
      : isAttacking
        ? -0.34 - creature.attackWindup * 0.22
        : isHunting
          ? -0.26
          : isListening
            ? -0.08
            : -0.16;
    this.torso.rotation.z = hunch;
    this.torso.position.y = 0.96 + Math.abs(Math.sin(this.animPhase)) * 0.045;

    // Head cocking when listening, scanning during search, or violently twitching when blinded by flashlight
    this.head.rotation.x = isBlinded
      ? Math.sin(simTime * 34) * 0.42
      : isListening
        ? 0.34
        : isSearching
          ? Math.sin(simTime * 2.2) * 0.18
          : Math.sin(simTime * 0.9) * 0.07;
    this.head.rotation.y = isBlinded
      ? Math.cos(simTime * 26) * 0.65
      : isSearching
        ? Math.sin(simTime * 1.9) * 0.55
        : 0;

    // Arms shield face when blinded by flashlight, or reach forward sharply during ATTACKING wind-up
    const armReach = isBlinded
      ? 1.95 + Math.sin(simTime * 22) * 0.16
      : isAttacking
        ? 1.15 + creature.attackWindup * 0.55
        : isHunting
          ? 0.52
          : 0.08;
    this.leftArm.rotation.z = -swing * 0.7 + armReach;
    this.rightArm.rotation.z = swing * 0.7 + armReach;

    // Eyes and molecular form destabilize & strobe when struck by the flashlight beam
    const strobe = flashHeat > 0.2 ? (Math.sin(simTime * 52) > 0 ? 4.8 : 0.15) : 0;
    this.eyeMat.emissiveIntensity =
      strobe > 0
        ? strobe
        : isAttacking
          ? 3.8
          : isHunting
            ? 2.6
            : creature.aiState === 'STALKING'
              ? 1.9
              : 0.9;
    this.auraLight.intensity = isBlinded
      ? 0.3 + Math.abs(Math.sin(simTime * 40)) * 1.9
      : isAttacking
        ? 1.15
        : isHunting
          ? 0.65
          : 0.28;
  }

  public dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}
