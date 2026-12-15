import * as pc from 'playcanvas';
import * as CANNON from 'cannon-es';
import {
  BlockBlueprint,
  CityBlueprint,
  GRAPHICS_PRESETS,
  GraphicsMode,
  HudSnapshot,
  MATERIAL_PHYSICS,
  MaterialKind,
  VEHICLES,
  VehicleId,
  WEAPONS,
  WeaponId,
} from './types';
import {
  DestructionAudio,
  createAsphaltTexture,
  createBrickTexture,
  createConcreteTexture,
  createEquirectSkyTexture,
  createGlassFacadeTexture,
  createHazardSteelTexture,
} from './textures';
import { CITY_SIZE, generateCityBlueprint } from './cityBlueprint';

interface BlockRuntime {
  bp: BlockBlueprint;
  entity: pc.Entity;
  body: CANNON.Body;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  countedFallen: boolean;
  startY: number;
}

interface VehicleRuntime {
  id: Exclude<VehicleId, 'foot'>;
  root: pc.Entity;
  visual: pc.Entity;
  turret?: pc.Entity;
  wheels: pc.Entity[];
  body: CANNON.Body;
  yaw: number;
  pitchLean: number;
  rollLean: number;
  speed: number;
  headlight?: pc.Entity;
}

interface ShardRuntime {
  entity: pc.Entity;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
}

interface ProjectileRuntime {
  entity: pc.Entity;
  weaponId: WeaponId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  isClusterChild: boolean;
}

interface VfxParticle {
  entity: pc.Entity;
  vx: number;
  vy: number;
  vz: number;
  scaleRate: number;
  life: number;
  maxLife: number;
  kind: 'fire' | 'smoke' | 'spark';
}

interface FlashLight {
  entity: pc.Entity;
  life: number;
  maxLife: number;
  peakIntensity: number;
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
  firing: boolean;
  joyX: number;
  joyY: number;
}

const FIXED_DT = 1 / 60;

export class CityWreckEngine {
  private canvas: HTMLCanvasElement;
  private app: pc.Application;
  private world: CANNON.World;
  private blueprint: CityBlueprint;
  private audio = new DestructionAudio();

  private graphicsMode: GraphicsMode;
  private cameraEntity: pc.Entity;
  private sunLight: pc.Entity;
  private fillLight: pc.Entity;

  private blocks: BlockRuntime[] = [];
  private blocksByBuilding = new Map<string, BlockRuntime[]>();
  private vehicles = new Map<Exclude<VehicleId, 'foot'>, VehicleRuntime>();
  private shards: ShardRuntime[] = [];
  private projectiles: ProjectileRuntime[] = [];
  private particles: VfxParticle[] = [];
  private flashLights: FlashLight[] = [];

  private materials: Record<string, pc.StandardMaterial> = {};
  private glassShardMat = new pc.StandardMaterial();
  private fireMat = new pc.StandardMaterial();
  private smokeMat = new pc.StandardMaterial();
  private sparkMat = new pc.StandardMaterial();
  private vehiclePaintMats: pc.StandardMaterial[] = [];

  // Player state
  private activeVehicle: VehicleId = 'bulldozer';
  private activeWeapon: WeaponId = 'rpg';
  private footPos = new pc.Vec3(0, 1.85, 34);
  private footVel = new pc.Vec3(0, 0, 0);
  private camYaw = 0; // 0 looks toward -Z (into the downtown glass towers)
  private camPitch = -0.14;
  private shakeIntensity = 0;
  private weaponCooldown = 0;

  // Score & telemetry
  private score = 0;
  private tonnageDestroyed = 0;
  private glassShattered = 0;
  private blocksDestroyed = 0;
  private fps = 60;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private hudTimer = 0;
  private simAccum = 0;
  private destroyed = false;
  private paused = false;

  public input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    brake: false,
    firing: false,
    joyX: 0,
    joyY: 0,
  };

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onScoreChange?: (score: number) => void;
  private resizeObserver: ResizeObserver | null = null;
  private bodyToBlock = new Map<number, BlockRuntime>();

  constructor(
    canvas: HTMLCanvasElement,
    initialGraphics: GraphicsMode,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onScoreChange?: (score: number) => void
  ) {
    this.canvas = canvas;
    this.graphicsMode = initialGraphics;
    this.onHudUpdate = onHudUpdate;
    this.onScoreChange = onScoreChange;
    this.blueprint = generateCityBlueprint();

    this.app = new pc.Application(canvas, {
      graphicsDeviceOptions: {
        antialias: initialGraphics === 'max',
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      },
    });
    this.app.setCanvasFillMode(pc.FILLMODE_NONE);
    this.app.setCanvasResolution(pc.RESOLUTION_AUTO);

    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -9.81, 0),
      allowSleep: true,
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    const solver = this.world.solver as CANNON.GSSolver;
    solver.iterations = 8;

    this.cameraEntity = new pc.Entity('main-camera');
    this.sunLight = new pc.Entity('sun-light');
    this.fillLight = new pc.Entity('sky-fill-light');

    this.setupLightingAndEnvironment();
    this.setupMaterials();
    this.setupCamera();
    this.buildStaticCityGround();
    this.buildDestructibleCity();
    this.buildVehicles();
    this.applyGraphicsPreset(initialGraphics);
    this.handleResize();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (canvas.parentElement) {
      this.resizeObserver.observe(canvas.parentElement);
    }

    this.app.on('update', (dt: number) => this.update(dt));
    this.app.start();

    // Mark scene ready after initial render
    requestAnimationFrame(() => {
      if (!this.destroyed) {
        this.canvas.setAttribute('data-scene-ready', 'true');
        this.emitHud();
      }
    });

    if (import.meta.env.DEV) this.exposeDebugHandle();
  }

  private setupLightingAndEnvironment(): void {
    const device = this.app.graphicsDevice;
    const equirect = createEquirectSkyTexture(device);
    const skyCubemap = pc.EnvLighting.generateSkyboxCubemap(equirect, 256);
    const lightSource = pc.EnvLighting.generateLightingSource(equirect, { size: 128 });
    const envAtlas = pc.EnvLighting.generateAtlas(lightSource, {
      size: 512,
      numReflectionSamples: 256,
      numAmbientSamples: 512,
    });

    this.app.scene.skybox = skyCubemap;
    this.app.scene.envAtlas = envAtlas;
    this.app.scene.skyboxMip = 0;
    this.app.scene.exposure = 1.18;
    this.app.scene.ambientLight = new pc.Color(0.24, 0.28, 0.36);

    // Golden-afternoon sunlit key light with crisp PCF3 shadows
    this.sunLight.addComponent('light', {
      type: 'directional',
      color: new pc.Color(1.0, 0.93, 0.82),
      intensity: 2.1,
      castShadows: true,
      shadowType: pc.SHADOW_PCF3_32F,
      shadowResolution: 2048,
      shadowDistance: 175,
      shadowBias: 0.08,
      normalOffsetBias: 0.06,
      shadowUpdateMode: pc.SHADOWUPDATE_REALTIME,
    });
    this.sunLight.setEulerAngles(48, 34, 0);
    this.app.root.addChild(this.sunLight);

    // Cool atmospheric fill light from opposite hemisphere so shadowed facades retain detail
    this.fillLight.addComponent('light', {
      type: 'directional',
      color: new pc.Color(0.52, 0.7, 0.96),
      intensity: 0.65,
      castShadows: false,
    });
    this.fillLight.setEulerAngles(-35, 210, 0);
    this.app.root.addChild(this.fillLight);
  }

  private setupMaterials(): void {
    const dev = this.app.graphicsDevice;
    const asphaltTex = createAsphaltTexture(dev);
    const concreteTex = createConcreteTexture(dev);
    const glassTex = createGlassFacadeTexture(dev);
    const brickTex = createBrickTexture(dev);
    const steelTex = createHazardSteelTexture(dev);

    const makeStd = (opts: {
      diffuse: pc.Color;
      map?: pc.Texture;
      tiling?: [number, number];
      metalness: number;
      gloss: number;
      clearCoat?: number;
      opacity?: number;
      emissive?: pc.Color;
    }): pc.StandardMaterial => {
      const m = new pc.StandardMaterial();
      m.useMetalness = true;
      m.diffuse = opts.diffuse;
      if (opts.map) m.diffuseMap = opts.map;
      if (opts.tiling) m.diffuseMapTiling = new pc.Vec2(opts.tiling[0], opts.tiling[1]);
      m.metalness = opts.metalness;
      m.gloss = opts.gloss;
      if (opts.clearCoat) {
        m.clearCoat = opts.clearCoat;
        m.clearCoatGloss = 0.96;
      }
      if (opts.opacity !== undefined && opts.opacity < 1) {
        m.opacity = opts.opacity;
        m.blendType = pc.BLEND_NORMAL;
        m.depthWrite = false;
        m.cull = pc.CULLFACE_NONE;
      }
      if (opts.emissive) m.emissive = opts.emissive;
      m.update();
      return m;
    };

    this.materials['ground'] = makeStd({
      diffuse: new pc.Color(0.52, 0.55, 0.59),
      map: concreteTex,
      tiling: [44, 44],
      metalness: 0.05,
      gloss: 0.25,
    });
    this.materials['road'] = makeStd({
      diffuse: new pc.Color(0.85, 0.87, 0.9),
      map: asphaltTex,
      tiling: [1, 14],
      metalness: 0.08,
      gloss: 0.42,
    });
    this.materials['roadX'] = makeStd({
      diffuse: new pc.Color(0.85, 0.87, 0.9),
      map: asphaltTex,
      tiling: [14, 1],
      metalness: 0.08,
      gloss: 0.42,
    });
    this.materials['plaza'] = makeStd({
      diffuse: new pc.Color(0.76, 0.78, 0.82),
      map: concreteTex,
      tiling: [10, 10],
      metalness: 0.1,
      gloss: 0.45,
    });
    this.materials['concrete'] = makeStd({
      diffuse: new pc.Color(0.84, 0.86, 0.9),
      map: concreteTex,
      tiling: [1.5, 1.5],
      metalness: 0.06,
      gloss: 0.28,
    });
    this.materials['brick'] = makeStd({
      diffuse: new pc.Color(0.95, 0.88, 0.84),
      map: brickTex,
      tiling: [2, 1.2],
      metalness: 0.04,
      gloss: 0.22,
    });
    this.materials['steel'] = makeStd({
      diffuse: new pc.Color(0.62, 0.68, 0.76),
      map: steelTex,
      tiling: [2, 1],
      metalness: 0.82,
      gloss: 0.76,
    });
    this.materials['glass'] = makeStd({
      diffuse: new pc.Color(0.76, 0.92, 1.0),
      map: glassTex,
      tiling: [1, 1],
      metalness: 0.22,
      gloss: 0.96,
      clearCoat: 1.0,
      opacity: 0.64,
    });
    this.materials['barrel'] = makeStd({
      diffuse: new pc.Color(0.94, 0.17, 0.12),
      metalness: 0.45,
      gloss: 0.62,
      emissive: new pc.Color(0.16, 0.02, 0.01),
    });
    this.materials['prop'] = makeStd({
      diffuse: new pc.Color(0.74, 0.76, 0.8),
      map: concreteTex,
      tiling: [1, 1],
      metalness: 0.1,
      gloss: 0.3,
    });

    this.glassShardMat = makeStd({
      diffuse: new pc.Color(0.84, 0.96, 1.0),
      metalness: 0.35,
      gloss: 0.98,
      clearCoat: 1.0,
      opacity: 0.78,
    });

    this.fireMat = makeStd({
      diffuse: new pc.Color(1, 0.55, 0.12),
      metalness: 0,
      gloss: 0.1,
      emissive: new pc.Color(2.4, 0.95, 0.2),
      opacity: 0.9,
    });
    this.smokeMat = makeStd({
      diffuse: new pc.Color(0.24, 0.25, 0.28),
      metalness: 0,
      gloss: 0.05,
      opacity: 0.58,
    });
    this.sparkMat = makeStd({
      diffuse: new pc.Color(1, 0.85, 0.4),
      metalness: 0,
      gloss: 0.1,
      emissive: new pc.Color(3.0, 2.2, 0.8),
    });
  }

  private setupCamera(): void {
    this.cameraEntity.addComponent('camera', {
      clearColor: new pc.Color(0.45, 0.66, 0.88),
      fov: 62,
      nearClip: 0.25,
      farClip: 450,
      toneMapping: pc.TONEMAP_ACES2,
    });
    this.cameraEntity.setPosition(0, 7, 45);
    this.app.root.addChild(this.cameraEntity);
  }

  private buildStaticCityGround(): void {
    // Physics ground plane
    const groundBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
      material: new CANNON.Material({ friction: 0.6, restitution: 0.1 }),
    });
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);

    // City perimeter invisible boundary walls so vehicles stay inside the 260m city
    const half = CITY_SIZE / 2;
    const wallSpecs: Array<[number, number, number, number, number]> = [
      [0, -half, CITY_SIZE, 20, 4],
      [0, half, CITY_SIZE, 20, 4],
      [-half, 0, 4, 20, CITY_SIZE],
      [half, 0, 4, 20, CITY_SIZE],
    ];
    for (const [wx, wz, sw, sh, sd] of wallSpecs) {
      const wb = new CANNON.Body({
        type: CANNON.Body.STATIC,
        shape: new CANNON.Box(new CANNON.Vec3(sw / 2, sh / 2, sd / 2)),
      });
      wb.position.set(wx, sh / 2, wz);
      this.world.addBody(wb);
    }

    // Visual base concrete slab
    const base = new pc.Entity('city-ground');
    base.addComponent('render', {
      type: 'box',
      material: this.materials['ground'],
      castShadows: false,
      receiveShadows: true,
    });
    base.setLocalScale(CITY_SIZE + 40, 0.4, CITY_SIZE + 40);
    base.setPosition(0, -0.2, 0);
    this.app.root.addChild(base);

    // Asphalt avenues & central plaza
    for (const r of this.blueprint.roads) {
      const e = new pc.Entity(`road_${r.x}_${r.z}`);
      const mat =
        r.kind === 'plaza'
          ? this.materials['plaza']
          : r.w > r.d
            ? this.materials['roadX']
            : this.materials['road'];
      e.addComponent('render', {
        type: 'box',
        material: mat,
        castShadows: false,
        receiveShadows: true,
      });
      e.setLocalScale(r.w, 0.08, r.d);
      e.setPosition(r.x, r.kind === 'plaza' ? 0.03 : 0.015, r.z);
      this.app.root.addChild(e);
    }

    // Distant non-colliding city skyline silhouette ring around the perimeter for huge metropolis scale
    const skylineMat = this.materials['concrete'];
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2;
      const dist = half + 32 + (i % 3) * 14;
      const sx = Math.cos(angle) * dist;
      const sz = Math.sin(angle) * dist;
      const h = 28 + ((i * 23) % 52);
      const w = 14 + (i % 4) * 5;
      const tower = new pc.Entity(`horizon_${i}`);
      tower.addComponent('render', {
        type: 'box',
        material: i % 2 === 0 ? this.materials['steel'] : skylineMat,
        castShadows: false,
        receiveShadows: false,
      });
      tower.setLocalScale(w, h, w);
      tower.setPosition(sx, h / 2, sz);
      this.app.root.addChild(tower);
    }
  }

  private buildDestructibleCity(): void {
    this.blocks = [];
    this.blocksByBuilding.clear();
    this.bodyToBlock.clear();

    for (const bp of this.blueprint.blocks) {
      const spec = MATERIAL_PHYSICS[bp.kind];
      const entity = new pc.Entity(bp.id);
      const primType = bp.kind === 'barrel' ? 'cylinder' : 'box';
      const baseMat = this.materials[bp.kind] ?? this.materials['concrete'];

      entity.addComponent('render', {
        type: primType,
        material: baseMat,
        castShadows: bp.kind !== 'glass',
        receiveShadows: true,
      });
      entity.setLocalScale(bp.w, bp.h, bp.d);
      entity.setPosition(bp.x, bp.y, bp.z);
      this.app.root.addChild(entity);

      const body = new CANNON.Body({
        mass: bp.massKg,
        shape: new CANNON.Box(new CANNON.Vec3(bp.w / 2, bp.h / 2, bp.d / 2)),
        material: new CANNON.Material({
          friction: spec.friction,
          restitution: spec.restitution,
        }),
        linearDamping: 0.08,
        angularDamping: 0.14,
        sleepSpeedLimit: 0.25,
        sleepTimeLimit: 0.45,
      });
      body.position.set(bp.x, bp.y, bp.z);
      if (bp.startsSleeping) {
        body.sleep();
      }
      this.world.addBody(body);

      const runtime: BlockRuntime = {
        bp,
        entity,
        body,
        hp: spec.hp,
        maxHp: spec.hp,
        destroyed: false,
        countedFallen: false,
        startY: bp.y,
      };

      this.blocks.push(runtime);
      this.bodyToBlock.set(body.id, runtime);
      const list = this.blocksByBuilding.get(bp.buildingId) ?? [];
      list.push(runtime);
      this.blocksByBuilding.set(bp.buildingId, list);

      // Listen for heavy collisions (falling slabs crushing glass or vehicles smashing walls!)
      body.addEventListener('collide', (ev: { body: CANNON.Body; contact: CANNON.ContactEquation }) => {
        if (runtime.destroyed) return;
        const relVel = Math.abs(ev.contact.getImpactVelocityAlongNormal());
        if (relVel < 3.8) return;
        const otherMass = ev.body.mass > 0 ? ev.body.mass : bp.massKg;
        const effectiveMass = Math.min(otherMass, bp.massKg * 8);
        const impulse = relVel * effectiveMass;

        if (impulse > spec.fractureImpulse) {
          if (bp.kind === 'glass') {
            this.shatterGlassBlock(runtime, ev.contact.ni, relVel);
          } else if (bp.kind === 'barrel') {
            this.detonateBarrel(runtime);
          } else if (impulse > spec.fractureImpulse * 1.45) {
            this.damageBlock(runtime, (impulse / spec.fractureImpulse) * 42);
            this.audio.playHeavyImpact(Math.min(1, relVel / 18));
          }
        }
      });
    }
  }

  private buildVehicles(): void {
    this.vehicles.clear();
    this.vehiclePaintMats = [];

    const wheelMat = new pc.StandardMaterial();
    wheelMat.useMetalness = true;
    wheelMat.diffuse = new pc.Color(0.11, 0.12, 0.14);
    wheelMat.metalness = 0.1;
    wheelMat.gloss = 0.25;
    wheelMat.update();

    const cabGlassMat = new pc.StandardMaterial();
    cabGlassMat.useMetalness = true;
    cabGlassMat.diffuse = new pc.Color(0.12, 0.24, 0.34);
    cabGlassMat.metalness = 0.2;
    cabGlassMat.gloss = 0.97;
    cabGlassMat.clearCoat = 1;
    cabGlassMat.clearCoatGloss = 0.98;
    cabGlassMat.update();

    const headlightMat = new pc.StandardMaterial();
    headlightMat.diffuse = new pc.Color(1, 0.98, 0.88);
    headlightMat.emissive = new pc.Color(2.6, 2.4, 1.8);
    headlightMat.update();

    const tailMat = new pc.StandardMaterial();
    tailMat.diffuse = new pc.Color(1, 0.12, 0.1);
    tailMat.emissive = new pc.Color(2.2, 0.18, 0.12);
    tailMat.update();

    const chromeMat = new pc.StandardMaterial();
    chromeMat.useMetalness = true;
    chromeMat.diffuse = new pc.Color(0.75, 0.78, 0.82);
    chromeMat.metalness = 0.92;
    chromeMat.gloss = 0.9;
    chromeMat.update();

    for (const spawn of this.blueprint.vehicleSpawns) {
      const spec = VEHICLES[spawn.id];
      const [w, h, l] = spec.size;

      const paintMat = new pc.StandardMaterial();
      paintMat.useMetalness = true;
      paintMat.diffuse = new pc.Color(spec.paintColor[0], spec.paintColor[1], spec.paintColor[2]);
      paintMat.metalness = spawn.id === 'tank' ? 0.35 : 0.65;
      paintMat.gloss = spawn.id === 'tank' ? 0.45 : 0.86;
      paintMat.clearCoat = spawn.id === 'tank' ? 0.1 : 1.0;
      paintMat.clearCoatGloss = 0.96;
      paintMat.update();
      this.vehiclePaintMats.push(paintMat);

      const root = new pc.Entity(`vehicle_${spawn.id}`);
      const visual = new pc.Entity('visual');
      root.addChild(visual);

      // Lower sculpted chassis
      const chassis = new pc.Entity('chassis');
      chassis.addComponent('render', { type: 'box', material: paintMat, castShadows: true, receiveShadows: true });
      chassis.setLocalScale(w, h * 0.56, l);
      chassis.setLocalPosition(0, -h * 0.1, 0);
      visual.addChild(chassis);

      // Cabin / greenhouse
      const cabin = new pc.Entity('cabin');
      cabin.addComponent('render', {
        type: 'box',
        material: spawn.id === 'tank' ? paintMat : cabGlassMat,
        castShadows: true,
        receiveShadows: true,
      });
      cabin.setLocalScale(w * 0.82, h * 0.44, l * 0.46);
      cabin.setLocalPosition(0, h * 0.34, spawn.id === 'bulldozer' ? -l * 0.1 : l * 0.06);
      visual.addChild(cabin);

      // Vehicle-specific hardware (Bulldozer steel ramming blade / Sports spoiler / Tank cannon turret)
      let turret: pc.Entity | undefined;
      if (spawn.id === 'bulldozer') {
        const plow = new pc.Entity('ram-blade');
        plow.addComponent('render', { type: 'box', material: chromeMat, castShadows: true, receiveShadows: true });
        plow.setLocalScale(w * 1.18, h * 0.62, 0.55);
        plow.setLocalPosition(0, -h * 0.14, -l * 0.55);
        plow.setLocalEulerAngles(-18, 0, 0);
        visual.addChild(plow);
      } else if (spawn.id === 'sports') {
        const wing = new pc.Entity('spoiler');
        wing.addComponent('render', { type: 'box', material: wheelMat, castShadows: true, receiveShadows: true });
        wing.setLocalScale(w * 0.92, 0.12, 0.45);
        wing.setLocalPosition(0, h * 0.42, l * 0.42);
        visual.addChild(wing);
      } else if (spawn.id === 'tank') {
        turret = new pc.Entity('turret');
        turret.setLocalPosition(0, h * 0.52, 0);
        const dome = new pc.Entity('turret-body');
        dome.addComponent('render', { type: 'box', material: paintMat, castShadows: true, receiveShadows: true });
        dome.setLocalScale(w * 0.66, h * 0.36, l * 0.42);
        turret.addChild(dome);

        const barrel = new pc.Entity('cannon-barrel');
        barrel.addComponent('render', { type: 'cylinder', material: chromeMat, castShadows: true, receiveShadows: true });
        barrel.setLocalScale(0.28, 4.4, 0.28);
        barrel.setLocalEulerAngles(90, 0, 0);
        barrel.setLocalPosition(0, 0.08, -2.5);
        turret.addChild(barrel);
        visual.addChild(turret);
      }

      // Headlights & taillights
      for (const side of [-1, 1]) {
        const hl = new pc.Entity('hl');
        hl.addComponent('render', { type: 'box', material: headlightMat, castShadows: false, receiveShadows: false });
        hl.setLocalScale(0.36, 0.2, 0.14);
        hl.setLocalPosition(side * w * 0.34, -h * 0.04, -l * 0.505);
        visual.addChild(hl);

        const tl = new pc.Entity('tl');
        tl.addComponent('render', { type: 'box', material: tailMat, castShadows: false, receiveShadows: false });
        tl.setLocalScale(0.4, 0.18, 0.14);
        tl.setLocalPosition(side * w * 0.34, -h * 0.04, l * 0.505);
        visual.addChild(tl);
      }

      // Real forward headlight illumination in Max mode
      const headlight = new pc.Entity('veh-headlight');
      headlight.addComponent('light', {
        type: 'spot',
        color: new pc.Color(1, 0.96, 0.85),
        intensity: 3.5,
        range: 42,
        innerConeAngle: 18,
        outerConeAngle: 38,
        castShadows: false,
      });
      headlight.setLocalPosition(0, 0.2, -l * 0.52);
      headlight.setLocalEulerAngles(-95, 0, 0);
      visual.addChild(headlight);

      // 4 Wheel assemblies
      const wheels: pc.Entity[] = [];
      const wheelPositions: [number, number][] = [
        [-w * 0.48, -l * 0.33],
        [w * 0.48, -l * 0.33],
        [-w * 0.48, l * 0.33],
        [w * 0.48, l * 0.33],
      ];
      const wheelRadius = spawn.id === 'sports' ? 0.42 : 0.62;
      for (const [wx, wz] of wheelPositions) {
        const wheel = new pc.Entity('wheel');
        wheel.addComponent('render', { type: 'cylinder', material: wheelMat, castShadows: true, receiveShadows: true });
        wheel.setLocalScale(wheelRadius * 2, 0.42, wheelRadius * 2);
        wheel.setLocalEulerAngles(0, 0, 90);
        wheel.setLocalPosition(wx, -h * 0.35, wz);
        visual.addChild(wheel);
        wheels.push(wheel);
      }

      root.setPosition(spawn.x, spawn.y, spawn.z);
      this.app.root.addChild(root);

      // Accurate vehicle mass physics body (1,650 kg / 6,800 kg / 14,500 kg)
      const body = new CANNON.Body({
        mass: spec.massKg,
        shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, l / 2)),
        material: new CANNON.Material({ friction: 0.15, restitution: 0.08 }),
        linearDamping: 0.05,
        angularDamping: 0.85,
      });
      body.position.set(spawn.x, spawn.y, spawn.z);
      body.fixedRotation = true;
      body.updateMassProperties();
      this.world.addBody(body);

      const vr: VehicleRuntime = {
        id: spawn.id,
        root,
        visual,
        turret,
        wheels,
        body,
        yaw: spawn.yaw,
        pitchLean: 0,
        rollLean: 0,
        speed: 0,
        headlight,
      };
      this.vehicles.set(spawn.id, vr);

      // Ramming physics: heavy vehicles smash through glass & concrete pillars with real momentum!
      body.addEventListener('collide', (ev: { body: CANNON.Body; contact: CANNON.ContactEquation }) => {
        const blk = this.bodyToBlock.get(ev.body.id);
        if (!blk || blk.destroyed) return;
        const speedMag = body.velocity.length();
        if (speedMag < 3.2) return;

        this.wakeBuilding(blk.bp.buildingId);
        const ramMomentum = speedMag * spec.massKg * spec.ramMultiplier;
        const matSpec = MATERIAL_PHYSICS[blk.bp.kind];

        if (blk.bp.kind === 'glass') {
          this.shatterGlassBlock(blk, ev.contact.ni, speedMag * 1.4);
          // Slight realistic velocity bleed when smashing through glass
          body.velocity.scale(0.96, body.velocity);
        } else if (blk.bp.kind === 'barrel') {
          this.detonateBarrel(blk);
        } else if (ramMomentum > matSpec.fractureImpulse * 1.2) {
          const forward = new CANNON.Vec3(-Math.sin(vr.yaw), 0.25, -Math.cos(vr.yaw));
          const push = Math.min(55000, ramMomentum * 0.45);
          blk.body.applyImpulse(forward.scale(push));
          this.damageBlock(blk, (ramMomentum / matSpec.fractureImpulse) * 32);
          this.shakeIntensity = Math.min(1.0, this.shakeIntensity + 0.35);
          this.audio.playHeavyImpact(Math.min(1, speedMag / 20));
        }
      });
    }
  }

  public applyGraphicsPreset(mode: GraphicsMode): void {
    this.graphicsMode = mode;
    const preset = GRAPHICS_PRESETS[mode];

    this.app.graphicsDevice.maxPixelRatio = Math.min(window.devicePixelRatio || 1, preset.dprCap);
    this.handleResize();

    const sun = this.sunLight.light;
    if (sun) {
      sun.castShadows = preset.shadows;
      sun.shadowResolution = preset.shadowResolution;
      sun.shadowDistance = preset.shadowDistance;
    }

    this.app.scene.skyboxIntensity = preset.envIntensity;
    this.app.scene.exposure = mode === 'max' ? 1.18 : 1.04;

    if (preset.fog) {
      this.app.scene.fog.type = pc.FOG_EXP2;
      this.app.scene.fog.color = new pc.Color(0.68, 0.78, 0.9);
      this.app.scene.fog.density = 0.0024;
    } else {
      this.app.scene.fog.type = pc.FOG_NONE;
    }

    if (this.cameraEntity.camera) {
      this.cameraEntity.camera.farClip = preset.farClip;
    }

    // Update glass & vehicle clearcoat reflections live
    const glassMat = this.materials['glass'];
    if (glassMat) {
      glassMat.clearCoat = preset.clearCoat ? 1.0 : 0;
      glassMat.gloss = preset.clearCoat ? 0.96 : 0.65;
      glassMat.update();
    }
    this.glassShardMat.clearCoat = preset.clearCoat ? 1.0 : 0;
    this.glassShardMat.update();

    for (const pm of this.vehiclePaintMats) {
      pm.clearCoat = preset.clearCoat ? 1.0 : 0;
      pm.update();
    }

    for (const v of this.vehicles.values()) {
      if (v.headlight && v.headlight.light) {
        v.headlight.light.enabled = preset.dynamicLights;
      }
    }

    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) Object.assign(this.input, { forward: false, backward: false, left: false, right: false, firing: false, brake: false, joyX: 0, joyY: 0 });
  }

  public setWeapon(id: WeaponId): void {
    this.activeWeapon = id;
    this.emitHud();
  }

  public setVehicle(id: VehicleId): void {
    if (id === 'foot' && this.activeVehicle !== 'foot') {
      const curr = this.vehicles.get(this.activeVehicle);
      if (curr) {
        this.footPos.set(curr.body.position.x + 3.5, Math.max(1.85, curr.body.position.y + 1), curr.body.position.z);
        this.footVel.set(0, 0, 0);
      }
    }
    this.activeVehicle = id;
    this.emitHud();
  }

  public cycleVehicle(): void {
    const order: VehicleId[] = ['bulldozer', 'sports', 'tank', 'foot'];
    const next = order[(order.indexOf(this.activeVehicle) + 1) % order.length] ?? 'bulldozer';
    this.setVehicle(next);
  }

  public setMuted(muted: boolean): void {
    this.audio.muted = muted;
    this.emitHud();
  }

  public addLookDelta(dx: number, dy: number): void {
    this.camYaw -= dx * 0.0042;
    this.camPitch = Math.max(-0.72, Math.min(0.65, this.camPitch - dy * 0.0036));
  }

  public fireWeapon(): void {
    if (this.weaponCooldown > 0) return;
    const spec = WEAPONS.find((w) => w.id === this.activeWeapon) ?? WEAPONS[0];
    if (!spec) return;
    this.weaponCooldown = spec.cooldownSec;
    this.audio.playShot(spec.id);

    const origin = this.cameraEntity.getPosition().clone();
    const forward = this.cameraEntity.forward.clone().normalize();
    const spawnPos = origin.clone().add(forward.clone().mulScalar(3.2));

    if (spec.id === 'shockwave') {
      // Instant kinetic cone shockwave blasting everything in front of the player!
      this.applyExplosion(
        spawnPos.x + forward.x * 12,
        Math.max(1.2, spawnPos.y + forward.y * 12),
        spawnPos.z + forward.z * 12,
        spec.blastRadius,
        spec.blastForce,
        spec.damage,
        forward
      );
      this.shakeIntensity = Math.min(1.0, this.shakeIntensity + 0.5);
      return;
    }

    this.spawnProjectile(
      spec.id,
      spawnPos.x,
      spawnPos.y,
      spawnPos.z,
      forward.x * spec.projectileSpeed,
      forward.y * spec.projectileSpeed + (spec.id === 'mortar' ? 14 : 1.5),
      forward.z * spec.projectileSpeed,
      false
    );
    this.shakeIntensity = Math.min(1.0, this.shakeIntensity + 0.18);
  }

  private spawnProjectile(
    weaponId: WeaponId,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    isClusterChild: boolean
  ): void {
    const entity = new pc.Entity('proj');
    entity.addComponent('render', {
      type: 'sphere',
      material: weaponId === 'railgun' ? this.sparkMat : this.fireMat,
      castShadows: false,
      receiveShadows: false,
    });
    const sz = weaponId === 'railgun' ? 0.32 : isClusterChild ? 0.42 : 0.56;
    entity.setLocalScale(sz, sz, sz);
    entity.setPosition(x, y, z);
    this.app.root.addChild(entity);

    this.projectiles.push({
      entity,
      weaponId,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      life: 4.5,
      isClusterChild,
    });
  }

  private wakeBuilding(buildingId: string): void {
    const list = this.blocksByBuilding.get(buildingId);
    if (!list) return;
    for (const b of list) {
      if (!b.destroyed) {
        b.body.wakeUp();
      }
    }
  }

  private shatterGlassBlock(blk: BlockRuntime, normal?: CANNON.Vec3, impactSpeed = 12): void {
    if (blk.destroyed) return;
    blk.destroyed = true;
    blk.entity.enabled = false;
    this.world.removeBody(blk.body);

    this.glassShattered += 1;
    this.blocksDestroyed += 1;
    this.tonnageDestroyed += blk.bp.massKg / 1000;
    this.addScore(MATERIAL_PHYSICS.glass.points);
    this.audio.playGlassShatter();
    this.wakeBuilding(blk.bp.buildingId);

    // Spawn spinning reflective 3D glass shards
    const preset = GRAPHICS_PRESETS[this.graphicsMode];
    const count = this.graphicsMode === 'max' ? 12 : 5;
    const pos = blk.body.position;
    const nx = normal ? normal.x : 0;
    const ny = normal ? normal.y : 0.35;
    const nz = normal ? normal.z : 1;

    for (let i = 0; i < count; i++) {
      if (this.shards.length >= preset.maxShards) {
        const oldest = this.shards.shift();
        if (oldest) oldest.entity.destroy();
      }
      const shard = new pc.Entity('glass-shard');
      shard.addComponent('render', {
        type: 'box',
        material: this.glassShardMat,
        castShadows: false,
        receiveShadows: false,
      });
      const sx = 0.28 + Math.random() * 0.72;
      const sy = 0.25 + Math.random() * 0.65;
      shard.setLocalScale(sx, sy, 0.06);
      shard.setPosition(
        pos.x + (Math.random() - 0.5) * blk.bp.w * 0.85,
        pos.y + (Math.random() - 0.5) * blk.bp.h * 0.85,
        pos.z + (Math.random() - 0.5) * blk.bp.d * 0.85
      );
      this.app.root.addChild(shard);

      const speed = Math.min(28, Math.max(6, impactSpeed * (0.6 + Math.random() * 0.8)));
      this.shards.push({
        entity: shard,
        vx: (nx + (Math.random() - 0.5) * 1.4) * speed,
        vy: Math.abs(ny) * speed * 0.6 + 2 + Math.random() * 6,
        vz: (nz + (Math.random() - 0.5) * 1.4) * speed,
        rx: (Math.random() - 0.5) * 520,
        ry: (Math.random() - 0.5) * 520,
        rz: (Math.random() - 0.5) * 520,
        life: 0,
        maxLife: 2.6 + Math.random() * 1.6,
      });
    }
  }

  private detonateBarrel(blk: BlockRuntime): void {
    if (blk.destroyed) return;
    blk.destroyed = true;
    blk.entity.enabled = false;
    const p = blk.body.position.clone();
    this.world.removeBody(blk.body);

    this.blocksDestroyed += 1;
    this.tonnageDestroyed += blk.bp.massKg / 1000;
    this.addScore(MATERIAL_PHYSICS.barrel.points);

    // Secondary chain-reaction explosion!
    this.applyExplosion(p.x, p.y + 0.5, p.z, 17, 88000, 165);
  }

  private damageBlock(blk: BlockRuntime, dmg: number): void {
    if (blk.destroyed) return;
    blk.hp -= dmg;
    if (blk.hp <= 0) {
      if (blk.bp.kind === 'glass') {
        this.shatterGlassBlock(blk);
      } else if (blk.bp.kind === 'barrel') {
        this.detonateBarrel(blk);
      } else {
        blk.destroyed = true;
        blk.entity.enabled = false;
        const p = blk.body.position.clone();
        this.world.removeBody(blk.body);
        this.blocksDestroyed += 1;
        this.tonnageDestroyed += blk.bp.massKg / 1000;
        this.addScore(MATERIAL_PHYSICS[blk.bp.kind].points);
        this.wakeBuilding(blk.bp.buildingId);
        this.spawnBurstParticles(p.x, p.y, p.z, 'smoke', 4);
      }
    }
  }

  private applyExplosion(
    ex: number,
    ey: number,
    ez: number,
    radius: number,
    force: number,
    damage: number,
    directionalBoost?: pc.Vec3
  ): void {
    this.audio.playExplosion(Math.min(1.4, radius / 14));
    this.shakeIntensity = Math.min(1.1, this.shakeIntensity + Math.min(0.75, radius / 22));

    this.spawnBurstParticles(ex, ey, ez, 'fire', this.graphicsMode === 'max' ? 10 : 4);
    this.spawnBurstParticles(ex, ey + 0.6, ez, 'smoke', this.graphicsMode === 'max' ? 8 : 3);
    this.spawnBurstParticles(ex, ey + 0.3, ez, 'spark', this.graphicsMode === 'max' ? 8 : 3);

    // Dynamic point-light explosion flash in Max mode
    if (GRAPHICS_PRESETS[this.graphicsMode].dynamicLights && this.flashLights.length < 4) {
      const fl = new pc.Entity('blast-light');
      fl.addComponent('light', {
        type: 'point',
        color: new pc.Color(1, 0.62, 0.2),
        intensity: 8.5,
        range: radius * 2.6,
        castShadows: false,
      });
      fl.setPosition(ex, ey + 1.2, ez);
      this.app.root.addChild(fl);
      this.flashLights.push({ entity: fl, life: 0, maxLife: 0.42, peakIntensity: 8.5 });
    }

    const rSq = radius * radius;
    const toDetonateBarrels: BlockRuntime[] = [];

    for (const blk of this.blocks) {
      if (blk.destroyed) continue;
      const dx = blk.body.position.x - ex;
      const dy = blk.body.position.y - ey;
      const dz = blk.body.position.z - ez;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq > rSq) continue;

      const dist = Math.max(0.8, Math.sqrt(distSq));
      const falloff = 1 - dist / radius;
      this.wakeBuilding(blk.bp.buildingId);

      if (blk.bp.kind === 'glass' && falloff > 0.16) {
        this.shatterGlassBlock(
          blk,
          new CANNON.Vec3(dx / dist, Math.max(0.2, dy / dist), dz / dist),
          14 + falloff * 18
        );
        continue;
      }

      if (blk.bp.kind === 'barrel' && falloff > 0.25) {
        toDetonateBarrels.push(blk);
        continue;
      }

      // True weight-accurate blast impulse (lighter objects fly far; heavy 2,600kg concrete slabs lurch & tip!)
      const impulseMag = force * falloff * falloff;
      const ix = (dx / dist + (directionalBoost ? directionalBoost.x * 1.4 : 0)) * impulseMag;
      const iy = (Math.max(0.35, dy / dist + 0.45) + (directionalBoost ? directionalBoost.y : 0)) * impulseMag;
      const iz = (dz / dist + (directionalBoost ? directionalBoost.z * 1.4 : 0)) * impulseMag;
      blk.body.applyImpulse(new CANNON.Vec3(ix, iy, iz));

      this.damageBlock(blk, damage * falloff);
    }

    // Apply blast wave push to nearby vehicles based on their actual vehicle mass!
    for (const v of this.vehicles.values()) {
      const dx = v.body.position.x - ex;
      const dy = v.body.position.y - ey;
      const dz = v.body.position.z - ez;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq > rSq) continue;
      const dist = Math.max(1.2, Math.sqrt(distSq));
      const falloff = 1 - dist / radius;
      const push = (force * 0.45 * falloff) / v.body.mass;
      v.body.velocity.x += (dx / dist) * push;
      v.body.velocity.y += Math.min(8, Math.abs(push) * 0.35);
      v.body.velocity.z += (dz / dist) * push;
    }

    // Trigger barrel chain reactions safely after loop
    for (const b of toDetonateBarrels) {
      this.detonateBarrel(b);
    }
  }

  private spawnBurstParticles(
    x: number,
    y: number,
    z: number,
    kind: 'fire' | 'smoke' | 'spark',
    count: number
  ): void {
    const maxP = GRAPHICS_PRESETS[this.graphicsMode].maxParticles;
    const mat = kind === 'fire' ? this.fireMat : kind === 'smoke' ? this.smokeMat : this.sparkMat;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= maxP) {
        const old = this.particles.shift();
        if (old) old.entity.destroy();
      }
      const p = new pc.Entity(`vfx_${kind}`);
      p.addComponent('render', {
        type: kind === 'spark' ? 'box' : 'sphere',
        material: mat,
        castShadows: false,
        receiveShadows: false,
      });
      const baseScale = kind === 'spark' ? 0.25 : kind === 'fire' ? 1.1 + Math.random() * 1.3 : 1.5 + Math.random() * 1.6;
      p.setLocalScale(baseScale, baseScale, baseScale);
      p.setPosition(x + (Math.random() - 0.5) * 1.6, y + Math.random() * 1.2, z + (Math.random() - 0.5) * 1.6);
      this.app.root.addChild(p);

      const spread = kind === 'spark' ? 24 : kind === 'fire' ? 9 : 6;
      this.particles.push({
        entity: p,
        vx: (Math.random() - 0.5) * spread,
        vy: kind === 'smoke' ? 3.5 + Math.random() * 4.5 : 3 + Math.random() * spread * 0.7,
        vz: (Math.random() - 0.5) * spread,
        scaleRate: kind === 'smoke' ? 2.4 : kind === 'fire' ? 3.2 : -0.35,
        life: 0,
        maxLife: kind === 'smoke' ? 1.6 + Math.random() * 0.9 : kind === 'fire' ? 0.42 + Math.random() * 0.2 : 0.55 + Math.random() * 0.3,
        kind,
      });
    }
  }

  private addScore(pts: number): void {
    this.score += Math.round(pts);
    this.onScoreChange?.(this.score);
  }

  public resetCity(): void {
    // Clear existing dynamic entities & physics bodies
    for (const blk of this.blocks) {
      if (!blk.destroyed) this.world.removeBody(blk.body);
      blk.entity.destroy();
    }
    for (const s of this.shards) s.entity.destroy();
    this.shards = [];
    for (const p of this.projectiles) p.entity.destroy();
    this.projectiles = [];
    for (const fx of this.particles) fx.entity.destroy();
    this.particles = [];

    // Reset vehicles to spawn positions
    for (const sp of this.blueprint.vehicleSpawns) {
      const v = this.vehicles.get(sp.id);
      if (v) {
        v.body.position.set(sp.x, sp.y, sp.z);
        v.body.velocity.set(0, 0, 0);
        v.body.angularVelocity.set(0, 0, 0);
        v.yaw = sp.yaw;
        v.speed = 0;
      }
    }

    for (const flash of this.flashLights) flash.entity.destroy();
    this.flashLights = [];
    this.weaponCooldown = 0;
    this.shakeIntensity = 0;
    this.simAccum = 0;
    this.score = 0;
    this.tonnageDestroyed = 0;
    this.glassShattered = 0;
    this.blocksDestroyed = 0;
    this.footPos.set(0, 1.85, 34);
    this.camYaw = 0;
    this.camPitch = -0.14;

    this.buildDestructibleCity();
    this.applyGraphicsPreset(this.graphicsMode);
    this.emitHud();
  }

  public stepSimulation(seconds: number): void {
    const steps = Math.max(1, Math.round(seconds / FIXED_DT));
    for (let i = 0; i < steps; i++) {
      this.stepFixed(FIXED_DT);
    }
    this.syncVisuals(FIXED_DT);
    this.emitHud();
  }

  private update(rawDt: number): void {
    if (this.destroyed || this.paused) return;
    const dt = Math.min(rawDt, 0.05);

    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.4) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.simAccum += dt;
    let substeps = 0;
    while (this.simAccum >= FIXED_DT && substeps < 4) {
      this.stepFixed(FIXED_DT);
      this.simAccum -= FIXED_DT;
      substeps += 1;
    }

    this.syncVisuals(dt);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private stepFixed(dt: number): void {
    if (this.weaponCooldown > 0) this.weaponCooldown = Math.max(0, this.weaponCooldown - dt);
    if (this.input.firing) this.fireWeapon();

    this.updatePlayerControls(dt);
    this.updateProjectiles(dt);
    this.world.step(FIXED_DT, dt, 2);

    // Check fallen upper-story blocks for gravitational structural collapse scoring!
    for (const blk of this.blocks) {
      if (blk.destroyed || blk.countedFallen) continue;
      const drop = blk.startY - blk.body.position.y;
      if (drop > 2.4 && blk.startY > 3.0) {
        blk.countedFallen = true;
        this.tonnageDestroyed += (blk.bp.massKg / 1000) * 0.5;
        this.addScore(Math.round(MATERIAL_PHYSICS[blk.bp.kind].points * 0.7));
      }
    }
  }

  private updatePlayerControls(dt: number): void {
    const throttleInput = (this.input.forward ? 1 : 0) - (this.input.backward ? 1 : 0) - this.input.joyY;
    const steerInput = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0) - this.input.joyX;
    const clampThrottle = Math.max(-1, Math.min(1, throttleInput));
    const clampSteer = Math.max(-1, Math.min(1, steerInput));

    if (this.activeVehicle === 'foot') {
      const spec = VEHICLES.foot;
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      const moveX = fwdX * clampThrottle - rightX * clampSteer;
      const moveZ = fwdZ * clampThrottle - rightZ * clampSteer;
      const len = Math.hypot(moveX, moveZ);
      if (len > 0.01) {
        this.footVel.x += (moveX / len) * spec.accel * dt;
        this.footVel.z += (moveZ / len) * spec.accel * dt;
      }
      const damp = Math.exp(-6.5 * dt);
      this.footVel.x *= damp;
      this.footVel.z *= damp;
      const horiz = Math.hypot(this.footVel.x, this.footVel.z);
      if (horiz > spec.maxSpeed) {
        this.footVel.x = (this.footVel.x / horiz) * spec.maxSpeed;
        this.footVel.z = (this.footVel.z / horiz) * spec.maxSpeed;
      }
      if (this.input.brake && this.footPos.y <= 1.9) {
        this.footVel.y = 8.5;
      }
      this.footVel.y -= 22 * dt;
      this.footPos.x = Math.max(-CITY_SIZE / 2 + 4, Math.min(CITY_SIZE / 2 - 4, this.footPos.x + this.footVel.x * dt));
      this.footPos.z = Math.max(-CITY_SIZE / 2 + 4, Math.min(CITY_SIZE / 2 - 4, this.footPos.z + this.footVel.z * dt));
      this.footPos.y = Math.max(1.85, this.footPos.y + this.footVel.y * dt);
      if (this.footPos.y <= 1.85) this.footVel.y = 0;
      return;
    }

    const v = this.vehicles.get(this.activeVehicle);
    if (!v) return;
    const spec = VEHICLES[v.id];

    // Forward vector at yaw 0 is (0, 0, -1)
    const fwdX = -Math.sin(v.yaw);
    const fwdZ = -Math.cos(v.yaw);
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);

    // Decompose horizontal velocity into longitudinal and lateral components
    let vLong = v.body.velocity.x * fwdX + v.body.velocity.z * fwdZ;
    let vLat = v.body.velocity.x * rightX + v.body.velocity.z * rightZ;

    // Steering scales naturally with movement (tank can pivot in place!)
    const steerScale = v.id === 'tank' ? 1 : Math.min(1, Math.abs(vLong) / 4.5 + 0.18);
    const reverseSign = vLong < -0.5 ? -1 : 1;
    v.yaw += clampSteer * spec.turnSpeed * steerScale * reverseSign * dt;

    // Longitudinal acceleration, braking & rolling drag
    if (Math.abs(clampThrottle) > 0.02) {
      vLong += clampThrottle * spec.accel * dt;
    } else {
      vLong *= Math.exp(-1.9 * dt);
    }
    if (this.input.brake) {
      vLong *= Math.exp(-6.2 * dt);
    }
    vLong = Math.max(-spec.maxSpeed * 0.45, Math.min(spec.maxSpeed, vLong));

    // Lateral tire grip (lower grip when handbraking in sports car for smooth drifting)
    const grip = this.input.brake && v.id === 'sports' ? 2.2 : v.id === 'tank' ? 10.0 : 7.2;
    vLat *= Math.exp(-grip * dt);

    const newFwdX = -Math.sin(v.yaw);
    const newFwdZ = -Math.cos(v.yaw);
    const newRightX = Math.cos(v.yaw);
    const newRightZ = -Math.sin(v.yaw);

    v.body.velocity.x = newFwdX * vLong + newRightX * vLat;
    v.body.velocity.z = newFwdZ * vLong + newRightZ * vLat;
    v.speed = vLong;

    // Visual suspension pitch & body roll lean
    const targetPitch = -clampThrottle * (v.id === 'sports' ? 2.6 : 1.6);
    const targetRoll = -clampSteer * Math.min(1, Math.abs(vLong) / 14) * (v.id === 'sports' ? 5.2 : 3.2);
    v.pitchLean += (targetPitch - v.pitchLean) * Math.min(1, dt * 8);
    v.rollLean += (targetRoll - v.rollLean) * Math.min(1, dt * 8);

    // Gently pull camera behind moving vehicle when user isn't aiming sideways
    if (Math.abs(clampSteer) > 0.1 && Math.abs(vLong) > 1.5) {
      const diff = Math.atan2(Math.sin(v.yaw - this.camYaw), Math.cos(v.yaw - this.camYaw));
      this.camYaw += diff * Math.min(1, dt * 2.4);
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p) continue;
      p.life -= dt;
      if (p.weaponId === 'mortar') p.vy -= 18 * dt;
      else if (p.weaponId === 'rpg') p.vy -= 2.2 * dt;

      const prevX = p.x;
      const prevY = p.y;
      const prevZ = p.z;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.entity.setPosition(p.x, p.y, p.z);

      let hit = p.y <= 0.35 || p.life <= 0;
      if (!hit) {
        // Swept proximity check against active city blocks
        for (const blk of this.blocks) {
          if (blk.destroyed) continue;
          const bx = blk.body.position.x;
          const by = blk.body.position.y;
          const bz = blk.body.position.z;
          const hw = blk.bp.w / 2 + 0.55;
          const hh = blk.bp.h / 2 + 0.55;
          const hd = blk.bp.d / 2 + 0.55;
          // Check midpoint + tip so fast railgun rounds never tunnel through thin glass panes!
          const mx = (prevX + p.x) * 0.5;
          const my = (prevY + p.y) * 0.5;
          const mz = (prevZ + p.z) * 0.5;
          const hitTip = Math.abs(p.x - bx) <= hw && Math.abs(p.y - by) <= hh && Math.abs(p.z - bz) <= hd;
          const hitMid = Math.abs(mx - bx) <= hw && Math.abs(my - by) <= hh && Math.abs(mz - bz) <= hd;
          if (hitTip || hitMid) {
            hit = true;
            if (blk.bp.kind === 'glass') {
              this.shatterGlassBlock(blk, new CANNON.Vec3(p.vx, p.vy, p.vz).unit(), 26);
              // Railgun slugs punch straight through glass panes and keep flying!
              if (p.weaponId === 'railgun') {
                hit = false;
              }
            }
            break;
          }
        }
      }

      if (hit) {
        const spec = WEAPONS.find((w) => w.id === p.weaponId) ?? WEAPONS[0];
        if (spec) {
          this.applyExplosion(p.x, Math.max(0.5, p.y), p.z, spec.blastRadius, spec.blastForce, spec.damage);
          if (spec.id === 'mortar' && !p.isClusterChild) {
            for (let c = 0; c < spec.clusterCount; c++) {
              const ang = (c / spec.clusterCount) * Math.PI * 2;
              this.spawnProjectile(
                'rpg',
                p.x,
                Math.max(2.2, p.y + 1.5),
                p.z,
                Math.cos(ang) * 14,
                10 + Math.random() * 6,
                Math.sin(ang) * 14,
                true
              );
            }
          }
        }
        p.entity.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private syncVisuals(dt: number): void {
    // Sync rigid-body city blocks
    for (const blk of this.blocks) {
      if (blk.destroyed) continue;
      if (blk.body.sleepState === CANNON.Body.SLEEPING) continue;
      const p = blk.body.position;
      const q = blk.body.quaternion;
      blk.entity.setPosition(p.x, p.y, p.z);
      blk.entity.setRotation(q.x, q.y, q.z, q.w);
    }

    // Sync vehicles + spinning wheels + tank turret tracking camera aim
    for (const v of this.vehicles.values()) {
      const p = v.body.position;
      v.root.setPosition(p.x, p.y, p.z);
      v.root.setEulerAngles(0, (v.yaw * 180) / Math.PI, 0);
      v.visual.setLocalEulerAngles(v.pitchLean, 0, v.rollLean);

      const wheelSpin = v.speed * dt * 110;
      for (const w of v.wheels) {
        w.rotateLocal(wheelSpin, 0, 0);
      }
      if (v.turret && this.activeVehicle === v.id) {
        const relYaw = ((this.camYaw - v.yaw) * 180) / Math.PI;
        v.turret.setLocalEulerAngles(0, relYaw, 0);
      }
    }

    // Update glass shards with realistic ballistic gravity & asphalt bounce
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      if (!s) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.entity.destroy();
        this.shards.splice(i, 1);
        continue;
      }
      s.vy -= 18.5 * dt;
      const pos = s.entity.getPosition();
      let ny = pos.y + s.vy * dt;
      if (ny < 0.08) {
        ny = 0.08;
        s.vy = -s.vy * 0.28;
        s.vx *= 0.65;
        s.vz *= 0.65;
      }
      s.entity.setPosition(pos.x + s.vx * dt, ny, pos.z + s.vz * dt);
      s.entity.rotate(s.rx * dt, s.ry * dt, s.rz * dt);
    }

    // Update explosion fire, smoke & spark particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const fx = this.particles[i];
      if (!fx) continue;
      fx.life += dt;
      if (fx.life >= fx.maxLife) {
        fx.entity.destroy();
        this.particles.splice(i, 1);
        continue;
      }
      if (fx.kind === 'spark') fx.vy -= 22 * dt;
      const pos = fx.entity.getPosition();
      fx.entity.setPosition(pos.x + fx.vx * dt, Math.max(0.1, pos.y + fx.vy * dt), pos.z + fx.vz * dt);
      const sc = fx.entity.getLocalScale();
      const next = Math.max(0.05, sc.x + fx.scaleRate * dt);
      fx.entity.setLocalScale(next, next, next);
    }

    // Update dynamic explosion flash lights
    for (let i = this.flashLights.length - 1; i >= 0; i--) {
      const fl = this.flashLights[i];
      if (!fl) continue;
      fl.life += dt;
      if (fl.life >= fl.maxLife) {
        fl.entity.destroy();
        this.flashLights.splice(i, 1);
        continue;
      }
      if (fl.entity.light) {
        fl.entity.light.intensity = fl.peakIntensity * (1 - fl.life / fl.maxLife);
      }
    }

    // Camera follow & impact shake
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.6);
    const sx = (Math.random() - 0.5) * this.shakeIntensity * 0.85;
    const sy = (Math.random() - 0.5) * this.shakeIntensity * 0.85;

    if (this.activeVehicle === 'foot') {
      this.cameraEntity.setPosition(this.footPos.x + sx, this.footPos.y + 0.4 + sy, this.footPos.z);
      this.cameraEntity.setEulerAngles((this.camPitch * 180) / Math.PI, (this.camYaw * 180) / Math.PI, 0);
    } else {
      const v = this.vehicles.get(this.activeVehicle);
      if (v) {
        const dist = this.activeVehicle === 'sports' ? 9.5 : 12.2;
        const height = this.activeVehicle === 'sports' ? 3.8 : 5.4;
        const camX = v.body.position.x + Math.sin(this.camYaw) * dist + sx;
        const camZ = v.body.position.z + Math.cos(this.camYaw) * dist;
        const camY = Math.max(1.4, v.body.position.y + height - Math.sin(this.camPitch) * 6 + sy);
        this.cameraEntity.setPosition(camX, camY, camZ);
        this.cameraEntity.lookAt(
          v.body.position.x - Math.sin(this.camYaw) * 14,
          v.body.position.y + 2.2 + Math.sin(this.camPitch) * 14,
          v.body.position.z - Math.cos(this.camYaw) * 14
        );
      }
    }
  }

  private emitHud(): void {
    let px = this.footPos.x;
    let pz = this.footPos.z;
    let speedKmh = Math.round(Math.hypot(this.footVel.x, this.footVel.z) * 3.6);
    if (this.activeVehicle !== 'foot') {
      const v = this.vehicles.get(this.activeVehicle);
      if (v) {
        px = v.body.position.x;
        pz = v.body.position.z;
        speedKmh = Math.round(v.body.velocity.length() * 3.6);
      }
    }

    const vehiclePositions: HudSnapshot['vehiclePositions'] = [];
    for (const v of this.vehicles.values()) {
      vehiclePositions.push({ id: v.id, x: v.body.position.x, z: v.body.position.z });
    }

    const intactBuildings = this.blueprint.buildingFootprints.map((fp) => {
      const list = this.blocksByBuilding.get(fp.id) ?? [];
      const alive = list.filter((b) => !b.destroyed && !b.countedFallen).length;
      return {
        x: fp.x,
        z: fp.z,
        w: fp.w,
        d: fp.d,
        intactRatio: list.length > 0 ? alive / list.length : 0,
      };
    });

    this.onHudUpdate({
      score: this.score,
      tonnageDestroyed: Number(this.tonnageDestroyed.toFixed(1)),
      glassShattered: this.glassShattered,
      blocksDestroyed: this.blocksDestroyed,
      totalBlocks: this.blocks.length,
      speedKmh,
      vehicle: this.activeVehicle,
      weapon: this.activeWeapon,
      graphicsMode: this.graphicsMode,
      fps: this.fps,
      playerX: px,
      playerZ: pz,
      playerYaw: this.camYaw,
      vehiclePositions,
      intactBuildings,
      soundMuted: this.audio.muted,
    });
  }

  private handleResize(): void {
    if (this.destroyed) return;
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w > 0 && h > 0) {
      this.app.resizeCanvas(w, h);
    }
  }

  private exposeDebugHandle(): void {
    const win = window as unknown as Record<string, unknown>;
    win['__game'] = {
      getState: () => ({
        score: this.score,
        tonnageDestroyed: this.tonnageDestroyed,
        glassShattered: this.glassShattered,
        blocksDestroyed: this.blocksDestroyed,
        totalBlocks: this.blocks.length,
        graphicsMode: this.graphicsMode,
        vehicle: this.activeVehicle,
        weapon: this.activeWeapon,
      }),
      setGraphicsMode: (m: GraphicsMode) => this.applyGraphicsPreset(m),
      setVehicle: (v: VehicleId) => this.setVehicle(v),
      setWeapon: (w: WeaponId) => this.setWeapon(w),
      fire: () => this.fireWeapon(),
      sim: (sec: number) => this.stepSimulation(sec),
    };
  }

  public dispose(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.audio.dispose();
    if (import.meta.env.DEV) delete (window as unknown as Record<string, unknown>)["__game"];
    this.app.destroy();
  }
}