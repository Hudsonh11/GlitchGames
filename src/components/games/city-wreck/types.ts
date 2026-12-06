export type GraphicsMode = 'min' | 'max';

export type WeaponId = 'rpg' | 'railgun' | 'mortar' | 'shockwave';

export type VehicleId = 'foot' | 'sports' | 'bulldozer' | 'tank';

export type MaterialKind = 'glass' | 'concrete' | 'brick' | 'steel' | 'barrel' | 'prop';

export interface GraphicsPreset {
  mode: GraphicsMode;
  label: string;
  dprCap: number;
  shadows: boolean;
  shadowResolution: number;
  shadowDistance: number;
  envIntensity: number;
  clearCoat: boolean;
  dynamicLights: boolean;
  fog: boolean;
  maxShards: number;
  maxParticles: number;
  farClip: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsMode, GraphicsPreset> = {
  min: {
    mode: 'min',
    label: 'Minimum',
    dprCap: 0.75,
    shadows: false,
    shadowResolution: 512,
    shadowDistance: 70,
    envIntensity: 0.35,
    clearCoat: false,
    dynamicLights: false,
    fog: false,
    maxShards: 32,
    maxParticles: 24,
    farClip: 240,
  },
  max: {
    mode: 'max',
    label: 'Max Ultra',
    dprCap: 2,
    shadows: true,
    shadowResolution: 2048,
    shadowDistance: 175,
    envIntensity: 1.35,
    clearCoat: true,
    dynamicLights: true,
    fog: true,
    maxShards: 150,
    maxParticles: 95,
    farClip: 450,
  },
};

export interface MaterialPhysicsSpec {
  massKg: number;
  hp: number;
  fractureImpulse: number;
  friction: number;
  restitution: number;
  points: number;
}

export const MATERIAL_PHYSICS: Record<MaterialKind, MaterialPhysicsSpec> = {
  glass: {
    massKg: 65,
    hp: 18,
    fractureImpulse: 180,
    friction: 0.25,
    restitution: 0.15,
    points: 45,
  },
  brick: {
    massKg: 950,
    hp: 95,
    fractureImpulse: 4200,
    friction: 0.65,
    restitution: 0.08,
    points: 85,
  },
  concrete: {
    massKg: 2600,
    hp: 170,
    fractureImpulse: 9500,
    friction: 0.72,
    restitution: 0.05,
    points: 130,
  },
  steel: {
    massKg: 1800,
    hp: 210,
    fractureImpulse: 11000,
    friction: 0.45,
    restitution: 0.18,
    points: 150,
  },
  barrel: {
    massKg: 140,
    hp: 25,
    fractureImpulse: 450,
    friction: 0.5,
    restitution: 0.2,
    points: 220,
  },
  prop: {
    massKg: 240,
    hp: 45,
    fractureImpulse: 1100,
    friction: 0.55,
    restitution: 0.14,
    points: 55,
  },
};

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  cooldownSec: number;
  projectileSpeed: number;
  blastRadius: number;
  blastForce: number;
  damage: number;
  clusterCount: number;
  colorHex: string;
}

export const WEAPONS: WeaponSpec[] = [
  {
    id: 'rpg',
    name: 'RPG-7 Launcher',
    shortName: 'RPG',
    cooldownSec: 0.72,
    projectileSpeed: 68,
    blastRadius: 15,
    blastForce: 72000,
    damage: 140,
    clusterCount: 1,
    colorHex: '#ff6b2b',
  },
  {
    id: 'railgun',
    name: 'Kinetic Railgun',
    shortName: 'Railgun',
    cooldownSec: 0.24,
    projectileSpeed: 155,
    blastRadius: 5.5,
    blastForce: 34000,
    damage: 95,
    clusterCount: 1,
    colorHex: '#38bdf8',
  },
  {
    id: 'mortar',
    name: 'Cluster Mortar',
    shortName: 'Cluster',
    cooldownSec: 1.35,
    projectileSpeed: 46,
    blastRadius: 18,
    blastForce: 95000,
    damage: 185,
    clusterCount: 4,
    colorHex: '#f59e0b',
  },
  {
    id: 'shockwave',
    name: 'Gravity Impulse',
    shortName: 'Shockwave',
    cooldownSec: 0.55,
    projectileSpeed: 0,
    blastRadius: 24,
    blastForce: 135000,
    damage: 70,
    clusterCount: 1,
    colorHex: '#a855f7',
  },
];

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  massKg: number;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  ramMultiplier: number;
  size: [number, number, number];
  paintColor: [number, number, number];
}

export const VEHICLES: Record<VehicleId, VehicleSpec> = {
  foot: {
    id: 'foot',
    name: 'On Foot',
    massKg: 85,
    maxSpeed: 16,
    accel: 65,
    turnSpeed: 2.6,
    ramMultiplier: 0.2,
    size: [0.9, 1.8, 0.9],
    paintColor: [0.2, 0.75, 0.95],
  },
  sports: {
    id: 'sports',
    name: 'GT Interceptor',
    massKg: 1650,
    maxSpeed: 46,
    accel: 42,
    turnSpeed: 2.5,
    ramMultiplier: 1.4,
    size: [2.2, 1.25, 4.7],
    paintColor: [0.85, 0.12, 0.16],
  },
  bulldozer: {
    id: 'bulldozer',
    name: 'Wrecking Rig',
    massKg: 6800,
    maxSpeed: 31,
    accel: 28,
    turnSpeed: 1.8,
    ramMultiplier: 3.2,
    size: [2.9, 2.5, 6.4],
    paintColor: [0.95, 0.68, 0.08],
  },
  tank: {
    id: 'tank',
    name: 'Siege Tank',
    massKg: 14500,
    maxSpeed: 22,
    accel: 22,
    turnSpeed: 1.45,
    ramMultiplier: 5.5,
    size: [3.4, 2.3, 6.6],
    paintColor: [0.24, 0.31, 0.23],
  },
};

export interface BlockBlueprint {
  id: string;
  buildingId: string;
  kind: MaterialKind;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  massKg: number;
  tint: [number, number, number];
  startsSleeping: boolean;
}

export interface RoadRect {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'road' | 'sidewalk' | 'plaza';
}

export interface VehicleSpawn {
  id: Exclude<VehicleId, 'foot'>;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface CityBlueprint {
  citySize: number;
  blocks: BlockBlueprint[];
  roads: RoadRect[];
  vehicleSpawns: VehicleSpawn[];
  buildingFootprints: Array<{ id: string; x: number; z: number; w: number; d: number; district: string }>;
}

export interface HudSnapshot {
  score: number;
  tonnageDestroyed: number;
  glassShattered: number;
  blocksDestroyed: number;
  totalBlocks: number;
  speedKmh: number;
  vehicle: VehicleId;
  weapon: WeaponId;
  graphicsMode: GraphicsMode;
  fps: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  vehiclePositions: Array<{ id: VehicleId; x: number; z: number }>;
  intactBuildings: Array<{ x: number; z: number; w: number; d: number; intactRatio: number }>;
  soundMuted: boolean;
}