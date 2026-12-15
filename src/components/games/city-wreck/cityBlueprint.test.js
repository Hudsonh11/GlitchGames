import { describe, test, expect } from 'bun:test';
import { generateCityBlueprint } from './cityBlueprint';
import { GRAPHICS_PRESETS } from './types';

describe('City Wreck city', () => {
  test('city has breakable glass and three distinct driveable vehicles', () => {
    const city = generateCityBlueprint();
    expect(city.blocks.filter(block => block.kind === 'glass').length).toBeGreaterThan(100);
    expect(city.vehicleSpawns.map(vehicle => vehicle.id).sort()).toEqual(['bulldozer', 'sports', 'tank']);
    expect(new Set(city.blocks.map(block => block.id)).size).toBe(city.blocks.length);
    expect(city.blocks.every(block => block.massKg > 0 && block.w > 0 && block.h > 0 && block.d > 0)).toBe(true);
  });
  test('Minimum and Max keep the same city but change rendering budgets', () => {
    expect(GRAPHICS_PRESETS.min.shadows).toBe(false);
    expect(GRAPHICS_PRESETS.max.shadows).toBe(true);
    expect(GRAPHICS_PRESETS.min.maxShards).toBeLessThan(GRAPHICS_PRESETS.max.maxShards);
    expect(generateCityBlueprint()).toEqual(generateCityBlueprint());
  });
});
