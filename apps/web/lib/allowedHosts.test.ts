import { describe, expect, test } from 'bun:test';
import { isAllowedHost, parseAllowedHosts } from './allowedHosts';

describe('parseAllowedHosts', () => {
  test('splits, trims and lowercases a list', () => {
    expect(parseAllowedHosts(' 127.0.0.1:3000 , LocalHost:3000 ,')).toEqual([
      '127.0.0.1:3000',
      'localhost:3000',
    ]);
  });
  test('unset or blank means no list', () => {
    expect(parseAllowedHosts(undefined)).toEqual([]);
    expect(parseAllowedHosts('  ')).toEqual([]);
  });
});

describe('isAllowedHost', () => {
  const allowed: string[] = ['127.0.0.1:4100', 'localhost:4100'];
  test('serves the listed hosts, whatever their case', () => {
    expect(isAllowedHost('127.0.0.1:4100', allowed)).toBe(true);
    expect(isAllowedHost('LOCALHOST:4100', allowed)).toBe(true);
  });
  test('refuses another name, another port and a missing header', () => {
    expect(isAllowedHost('evil.example:4100', allowed)).toBe(false);
    expect(isAllowedHost('127.0.0.1:4101', allowed)).toBe(false);
    expect(isAllowedHost(null, allowed)).toBe(false);
  });
  test('with no list every host is served', () => {
    expect(isAllowedHost('anything.example', [])).toBe(true);
    expect(isAllowedHost(null, [])).toBe(true);
  });
});
