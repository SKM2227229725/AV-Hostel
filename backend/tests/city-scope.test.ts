import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeRegex,
  normalizeCityKey,
  getCityPattern,
  buildCitiesRegex,
  isCityInAssignedScope,
} from '../src/shared/city-scope.utils';

describe('Shared Utilities - City Scope & Normalization', () => {
  describe('escapeRegex', () => {
    it('should escape all regex special characters', () => {
      const input = 'hello.world*test(1)+[2]?^${}|\\';
      const escaped = escapeRegex(input);
      assert.strictEqual(escaped, 'hello\\.world\\*test\\(1\\)\\+\\[2\\]\\?\\^\\$\\{\\}\\|\\\\');
      const regex = new RegExp(escaped);
      assert.ok(regex.test(input));
    });

    it('should return unchanged string when no special characters exist', () => {
      assert.strictEqual(escapeRegex('delhi'), 'delhi');
    });
  });

  describe('normalizeCityKey', () => {
    it('should canonicalize Bengaluru variants to "bengaluru"', () => {
      assert.strictEqual(normalizeCityKey('Bengaluru'), 'bengaluru');
      assert.strictEqual(normalizeCityKey('  bengaluru  '), 'bengaluru');
      assert.strictEqual(normalizeCityKey('Bengeluru'), 'bengaluru');
      assert.strictEqual(normalizeCityKey('Bangalore'), 'bengaluru');
      assert.strictEqual(normalizeCityKey('BLR'), 'bengaluru');
    });

    it('should canonicalize Mumbai variants to "mumbai"', () => {
      assert.strictEqual(normalizeCityKey('Mumbai'), 'mumbai');
      assert.strictEqual(normalizeCityKey('Bombay'), 'mumbai');
    });

    it('should canonicalize Chennai variants to "chennai"', () => {
      assert.strictEqual(normalizeCityKey('Chennai'), 'chennai');
      assert.strictEqual(normalizeCityKey('Madras'), 'chennai');
    });

    it('should canonicalize Kolkata variants to "kolkata"', () => {
      assert.strictEqual(normalizeCityKey('Kolkata'), 'kolkata');
      assert.strictEqual(normalizeCityKey('Calcutta'), 'kolkata');
    });

    it('should trim and lowercase standard cities', () => {
      assert.strictEqual(normalizeCityKey('  Pune  '), 'pune');
      assert.strictEqual(normalizeCityKey('New Delhi'), 'new delhi');
    });
  });

  describe('getCityPattern', () => {
    it('should return expansion pattern for aliased cities', () => {
      assert.strictEqual(getCityPattern('Bangalore'), 'bengaluru|bengeluru|bangalore|blr');
      assert.strictEqual(getCityPattern('Mumbai'), 'mumbai|bombay');
      assert.strictEqual(getCityPattern('Madras'), 'chennai|madras');
      assert.strictEqual(getCityPattern('Calcutta'), 'kolkata|calcutta');
    });

    it('should escape and return unaliased cities', () => {
      assert.strictEqual(getCityPattern('Hyderabad'), 'Hyderabad');
    });
  });

  describe('buildCitiesRegex', () => {
    it('should return null when cities array is empty or contains only whitespace', () => {
      assert.strictEqual(buildCitiesRegex([]), null);
      assert.strictEqual(buildCitiesRegex(['   ', '']), null);
    });

    it('should build case-insensitive regex matching aliases', () => {
      const regex = buildCitiesRegex(['Bangalore', 'Mumbai']);
      assert.ok(regex !== null);
      assert.ok(regex.test('Bengaluru'));
      assert.ok(regex.test('bangalore'));
      assert.ok(regex.test('BLR'));
      assert.ok(regex.test('Bombay'));
      assert.ok(regex.test('Mumbai'));
      assert.ok(!regex.test('Delhi'));
    });
  });

  describe('isCityInAssignedScope', () => {
    it('should allow all cities when scopeType is platform_all', () => {
      assert.strictEqual(isCityInAssignedScope('Jaipur', ['Delhi'], 'platform_all'), true);
      assert.strictEqual(isCityInAssignedScope(null, null, 'platform_all'), true);
    });

    it('should allow all cities when assignedCities is empty or omitted (platform-wide)', () => {
      assert.strictEqual(isCityInAssignedScope('Pune', []), true);
      assert.strictEqual(isCityInAssignedScope('Pune', null), true);
      assert.strictEqual(isCityInAssignedScope('Pune', undefined), true);
    });

    it('should return false if target city is missing but scope is constrained', () => {
      assert.strictEqual(isCityInAssignedScope(null, ['Bengaluru']), false);
      assert.strictEqual(isCityInAssignedScope('', ['Bengaluru']), false);
    });

    it('should accurately match target city with alias recognition', () => {
      assert.strictEqual(isCityInAssignedScope('Bangalore', ['Bengaluru']), true);
      assert.strictEqual(isCityInAssignedScope('blr', ['bengaluru']), true);
      assert.strictEqual(isCityInAssignedScope('Bombay', ['Mumbai']), true);
      assert.strictEqual(isCityInAssignedScope('Pune', ['Bengaluru', 'Mumbai']), false);
    });
  });
});
