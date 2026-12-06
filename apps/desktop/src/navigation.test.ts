import { describe, expect, test } from 'bun:test';
import { isAppUrl, isOpenableExternally } from './navigation';

describe('isAppUrl', () => {
  const origin = 'http://127.0.0.1:4100';
  test('accepts pages of the app', () => {
    expect(isAppUrl('http://127.0.0.1:4100/projects/1', origin)).toBe(true);
  });
  test('refuses another host, port, scheme or garbage', () => {
    expect(isAppUrl('http://localhost:4100/', origin)).toBe(false);
    expect(isAppUrl('http://127.0.0.1:4101/', origin)).toBe(false);
    expect(isAppUrl('https://127.0.0.1:4100/', origin)).toBe(false);
    expect(isAppUrl('http://127.0.0.1:4100.evil.example/', origin)).toBe(false);
    expect(isAppUrl('not a url', origin)).toBe(false);
  });
});

describe('isOpenableExternally', () => {
  test('only web addresses', () => {
    expect(isOpenableExternally('https://example.com/a')).toBe(true);
    expect(isOpenableExternally('http://example.com')).toBe(true);
    for (const link of [
      'file:///etc/passwd',
      'javascript:alert(1)',
      'ms-msdt:/id',
      'smb://host/share',
      'nonsense',
    ]) {
      expect(isOpenableExternally(link)).toBe(false);
    }
  });
});
