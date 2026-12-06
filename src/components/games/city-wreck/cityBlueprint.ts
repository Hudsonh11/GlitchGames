import { BlockBlueprint, CityBlueprint, MATERIAL_PHYSICS, MaterialKind, RoadRect, VehicleSpawn } from './types';

export const CITY_SIZE = 260;

/**
 * Pure TypeScript city generator creating a massive 260m x 260m destructible metropolis
 * with 4 avenues, glass skyscrapers, commercial showrooms, brick warehouses, a glass skybridge,
 * explosive fuel yards, street furniture, and 3 drivable heavy vehicles.
 */
export function generateCityBlueprint(): CityBlueprint {
  const blocks: BlockBlueprint[] = [];
  const roads: RoadRect[] = [];
  const buildingFootprints: CityBlueprint['buildingFootprints'] = [];
  let seq = 0;

  const pushBlock = (
    buildingId: string,
    kind: MaterialKind,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: [number, number, number],
    massScale = 1
  ) => {
    const spec = MATERIAL_PHYSICS[kind];
    blocks.push({
      id: `blk_${seq++}`,
      buildingId,
      kind,
      x,
      y,
      z,
      w,
      h,
      d,
      massKg: Math.round(spec.massKg * massScale),
      tint,
      startsSleeping: true,
    });
  };

  // Major 4-lane asphalt avenues (North-South and East-West grid)
  const avenueCoords = [-88, -32, 32, 88];
  for (const c of avenueCoords) {
    roads.push({ x: c, z: 0, w: 15, d: CITY_SIZE, kind: 'road' });
    roads.push({ x: 0, z: c, w: CITY_SIZE, d: 15, kind: 'road' });
  }
  // Central civic plaza
  roads.push({ x: 0, z: 0, w: 46, d: 46, kind: 'plaza' });

  // Helper: Glass Curtain-Wall Skyscraper (concrete corner pillars + floor slabs + breakable glass walls)
  const buildGlassTower = (
    id: string,
    cx: number,
    cz: number,
    floors: number,
    width: number,
    depth: number,
    glassTint: [number, number, number],
    district: string
  ) => {
    buildingFootprints.push({ id, x: cx, z: cz, w: width, d: depth, district });
    const floorH = 3.6;
    const slabH = 0.55;
    const colW = 1.15;
    const hw = width / 2;
    const hd = depth / 2;

    for (let f = 0; f < floors; f++) {
      const baseY = f * floorH;
      const wallY = baseY + (floorH - slabH) / 2;
      const wallH = floorH - slabH;

      // 4 reinforced concrete corner support columns (accurate heavy weight: 2,600kg+)
      const corners: [number, number][] = [
        [cx - hw + colW / 2, cz - hd + colW / 2],
        [cx + hw - colW / 2, cz - hd + colW / 2],
        [cx - hw + colW / 2, cz + hd - colW / 2],
        [cx + hw - colW / 2, cz + hd - colW / 2],
      ];
      for (const [px, pz] of corners) {
        pushBlock(id, 'concrete', px, wallY, pz, colW, wallH, colW, [0.76, 0.79, 0.84], 1.15);
      }

      // Breakable reflective glass curtain panels on all 4 facades
      const glassW = Math.max(2, width - colW * 2 - 0.12);
      const glassD = Math.max(2, depth - colW * 2 - 0.12);
      pushBlock(id, 'glass', cx, wallY, cz - hd + 0.2, glassW, wallH, 0.28, glassTint, 1);
      pushBlock(id, 'glass', cx, wallY, cz + hd - 0.2, glassW, wallH, 0.28, glassTint, 1);
      pushBlock(id, 'glass', cx - hw + 0.2, wallY, cz, 0.28, wallH, glassD, glassTint, 1);
      pushBlock(id, 'glass', cx + hw - 0.2, wallY, cz, 0.28, wallH, glassD, glassTint, 1);

      // Heavy precast concrete floor slab resting on the 4 corner pillars
      pushBlock(
        id,
        'concrete',
        cx,
        baseY + floorH - slabH / 2,
        cz,
        width + 0.2,
        slabH,
        depth + 0.2,
        [0.64, 0.67, 0.72],
        1.45
      );
    }

    // Rooftop steel mechanical penthouse
    const roofY = floors * floorH;
    pushBlock(id, 'steel', cx, roofY + 1.1, cz, width * 0.45, 2.2, depth * 0.45, [0.42, 0.47, 0.54], 0.9);
  };

  // Helper: Brick & Glass Commercial Showroom (easy to smash straight through with a vehicle!)
  const buildGlassShowroom = (id: string, cx: number, cz: number, district: string) => {
    buildingFootprints.push({ id, x: cx, z: cz, w: 14, d: 10, district });
    const h = 4.2;
    // Wide panoramic street-level glass panels along front & back
    for (const dx of [-4.2, 0, 4.2]) {
      pushBlock(id, 'glass', cx + dx, h / 2, cz - 4.8, 3.8, h, 0.26, [0.58, 0.85, 0.98], 0.9);
      pushBlock(id, 'glass', cx + dx, h / 2, cz + 4.8, 3.8, h, 0.26, [0.58, 0.85, 0.98], 0.9);
    }
    // Brick side masonry walls
    pushBlock(id, 'brick', cx - 6.6, h / 2, cz, 0.9, h, 9.2, [0.76, 0.42, 0.32], 1.1);
    pushBlock(id, 'brick', cx + 6.6, h / 2, cz, 0.9, h, 9.2, [0.76, 0.42, 0.32], 1.1);
    // Steel roof deck
    pushBlock(id, 'steel', cx, h + 0.35, cz, 14.4, 0.7, 10.4, [0.35, 0.39, 0.46], 1.3);
    // Second-story glass gallery
    pushBlock(id, 'glass', cx, h + 2.3, cz - 3.6, 10.5, 3.2, 0.26, [0.65, 0.88, 1.0], 0.9);
    pushBlock(id, 'glass', cx, h + 2.3, cz + 3.6, 10.5, 3.2, 0.26, [0.65, 0.88, 1.0], 0.9);
    pushBlock(id, 'concrete', cx - 5.4, h + 2.3, cz, 0.9, 3.2, 7.2, [0.78, 0.8, 0.83], 1);
    pushBlock(id, 'concrete', cx + 5.4, h + 2.3, cz, 0.9, 3.2, 7.2, [0.78, 0.8, 0.83], 1);
    pushBlock(id, 'concrete', cx, h + 4.2, cz, 12.2, 0.6, 8.2, [0.68, 0.71, 0.75], 1.2);
  };

  // Helper: Brick Industrial Warehouse + Explosive Fuel Depot
  const buildIndustrialBlock = (id: string, cx: number, cz: number, district: string) => {
    buildingFootprints.push({ id, x: cx, z: cz, w: 14, d: 12, district });
    const h = 4.6;
    pushBlock(id, 'brick', cx - 6.4, h / 2, cz, 1.0, h, 11.4, [0.72, 0.38, 0.28], 1.2);
    pushBlock(id, 'brick', cx + 6.4, h / 2, cz, 1.0, h, 11.4, [0.72, 0.38, 0.28], 1.2);
    pushBlock(id, 'brick', cx, h / 2, cz - 5.5, 11.6, h, 1.0, [0.68, 0.35, 0.26], 1.2);
    pushBlock(id, 'glass', cx, h / 2, cz + 5.5, 11.4, h, 0.3, [0.75, 0.88, 0.94], 1);
    pushBlock(id, 'steel', cx, h + 0.4, cz, 14.2, 0.8, 12.2, [0.44, 0.47, 0.52], 1.35);

    // Explosive red fuel barrels stacked outside the warehouse
    for (let i = 0; i < 4; i++) {
      pushBlock(
        id,
        'barrel',
        cx - 4.2 + i * 2.6,
        0.95,
        cz + 8.2,
        1.05,
        1.85,
        1.05,
        [0.92, 0.18, 0.14],
        1
      );
    }
  };

  // === DISTRICT 1: CENTRAL GLASS PLAZA & TWIN SKYBRIDGE TOWERS ===
  // Twin glass towers right beside the central avenue connected by a glass-walled skybridge!
  buildGlassTower('twin_west', -13, -10, 5, 10, 10, [0.48, 0.78, 0.98], 'Downtown Core');
  buildGlassTower('twin_east', 13, -10, 5, 10, 10, [0.52, 0.82, 0.98], 'Downtown Core');
  // Elevated Glass Skybridge spanning between Twin West and Twin East at 3rd floor
  buildingFootprints.push({ id: 'skybridge', x: 0, z: -10, w: 16, d: 4.5, district: 'Downtown Core' });
  pushBlock('skybridge', 'steel', 0, 11.2, -10, 15.6, 0.65, 4.4, [0.32, 0.38, 0.48], 1.3);
  pushBlock('skybridge', 'glass', 0, 13.0, -12.0, 15.2, 2.9, 0.25, [0.62, 0.9, 1.0], 0.9);
  pushBlock('skybridge', 'glass', 0, 13.0, -8.0, 15.2, 2.9, 0.25, [0.62, 0.9, 1.0], 0.9);
  pushBlock('skybridge', 'steel', 0, 14.7, -10, 15.6, 0.55, 4.4, [0.36, 0.42, 0.52], 1.1);

  // Iconic Central Glass Pavilion directly ahead of player spawn (instant glass-smashing target!)
  buildGlassShowroom('central_pavilion', 0, 14, 'Downtown Core');

  // === DISTRICT 2: NORTH-WEST & NORTH-EAST SKYSCRAPER CORRIDORS ===
  buildGlassTower('tower_nw1', -60, -60, 6, 12, 12, [0.42, 0.72, 0.95], 'Financial District');
  buildGlassTower('tower_nw2', -60, -2, 5, 11, 11, [0.56, 0.82, 0.92], 'Financial District');
  buildGlassTower('tower_ne1', 60, -60, 6, 12, 12, [0.38, 0.68, 0.94], 'Tech Spire');
  buildGlassTower('tower_ne2', 60, -2, 4, 11, 11, [0.62, 0.85, 0.96], 'Tech Spire');
  buildGlassTower('tower_north', 0, -60, 7, 13, 12, [0.45, 0.76, 0.98], 'Apex Tower');

  // === DISTRICT 3: SOUTH COMMERCIAL SHOWROOMS ===
  buildGlassShowroom('showroom_sw', -60, 60, 'Showroom Strip');
  buildGlassShowroom('showroom_s', 0, 62, 'Showroom Strip');
  buildGlassShowroom('showroom_se', 60, 60, 'Showroom Strip');

  // === DISTRICT 4: OUTER INDUSTRIAL & FUEL DEPOTS ===
  buildIndustrialBlock('depot_w', -112, 0, 'Industrial Yard');
  buildIndustrialBlock('depot_e', 112, 0, 'Industrial Yard');
  buildIndustrialBlock('depot_nw', -112, -60, 'Industrial Yard');
  buildIndustrialBlock('depot_se', 112, 60, 'Industrial Yard');
  buildGlassTower('tower_sw_outer', -112, 60, 4, 11, 11, [0.54, 0.8, 0.95], 'West Bay');
  buildGlassTower('tower_ne_outer', 112, -60, 5, 11, 11, [0.48, 0.74, 0.96], 'East Harbor');

  // Street-level destructible concrete barriers, glass bus shelters & explosive barrels along main avenues
  const barrelSpots: [number, number][] = [
    [-10, 4], [10, 4], [-22, -16], [22, -16],
    [-46, -24], [46, -24], [-46, 32], [46, 32],
    [-16, -46], [16, -46],
  ];
  for (let i = 0; i < barrelSpots.length; i++) {
    const spot = barrelSpots[i];
    if (!spot) continue;
    const [bx, bz] = spot;
    pushBlock(`fuel_cluster_${i}`, 'barrel', bx, 0.95, bz, 1.05, 1.85, 1.05, [0.94, 0.16, 0.12], 1);
    pushBlock(`fuel_cluster_${i}`, 'barrel', bx + 1.25, 0.95, bz + 0.4, 1.05, 1.85, 1.05, [0.94, 0.16, 0.12], 1);
  }

  // Roadside glass bus shelters & jersey barriers
  const propSpots: [number, number][] = [
    [-22, 16], [22, 16], [-42, 8], [42, 8],
    [-22, -44], [22, -44], [-74, -22], [74, -22],
  ];
  for (let i = 0; i < propSpots.length; i++) {
    const spot = propSpots[i];
    if (!spot) continue;
    const [px, pz] = spot;
    // Glass bus shelter pane + concrete base
    pushBlock(`shelter_${i}`, 'glass', px, 1.6, pz, 4.2, 3.0, 0.22, [0.62, 0.92, 1.0], 0.7);
    pushBlock(`shelter_${i}`, 'prop', px - 2.2, 0.7, pz, 0.65, 1.4, 1.4, [0.75, 0.77, 0.8], 1);
  }

  // 3 Drivable Physics Vehicles parked on the central avenues ready to enter or smash into buildings
  const vehicleSpawns: VehicleSpawn[] = [
    { id: 'sports', x: -16, y: 0.9, z: 32, yaw: 0 },
    { id: 'bulldozer', x: 16, y: 1.5, z: 32, yaw: 0 },
    { id: 'tank', x: 0, y: 1.4, z: 42, yaw: 0 },
  ];

  return {
    citySize: CITY_SIZE,
    blocks,
    roads,
    vehicleSpawns,
    buildingFootprints,
  };
}