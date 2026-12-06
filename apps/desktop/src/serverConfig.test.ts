import { describe, expect, test } from 'bun:test';
import { buildServerEnvironment } from './serverConfig';

const settings = {
  port: 4100,
  dataDirectory: '/data/lpm',
  authSecret: 's'.repeat(48),
  authorName: 'Ada',
};

describe('buildServerEnvironment', () => {
  const env = buildServerEnvironment(settings, {
    PATH: '/usr/bin',
    DATABASE_URL: 'postgresql://real/db',
    NODE_OPTIONS: '--use-openssl-ca',
    IDENTITY_PROVIDER: 'builtin',
    LMS_STORAGE: 'database',
  });

  test('runs on this computer only, as plain Node, in production', () => {
    expect(env['HOSTNAME']).toBe('127.0.0.1');
    expect(env['PORT']).toBe('4100');
    expect(env['ELECTRON_RUN_AS_NODE']).toBe('1');
    expect(env['NODE_ENV']).toBe('production');
  });

  test('keeps courses as files for one trusted person', () => {
    expect(env['LMS_STORAGE']).toBe('files');
    expect(env['LMS_DATA_DIR']).toBe('/data/lpm');
    expect(env['IDENTITY_PROVIDER']).toBe('single-user');
    expect(env['IDENTITY_SINGLE_USER_ACKNOWLEDGED']).toBe('true');
    expect(env['SINGLE_USER_NAME']).toBe('Ada');
  });

  test('answers only to its own address', () => {
    expect(env['LMS_ALLOWED_HOSTS']).toBe('127.0.0.1:4100,localhost:4100');
  });

  test('inherits the system environment but drops a database setting', () => {
    expect(env['PATH']).toBe('/usr/bin');
    expect('DATABASE_URL' in env).toBe(false);
    expect('NODE_OPTIONS' in env).toBe(false);
  });

  test('our settings win over inherited ones', () => {
    expect(env['IDENTITY_PROVIDER']).toBe('single-user');
    expect(env['LMS_STORAGE']).toBe('files');
  });
});
