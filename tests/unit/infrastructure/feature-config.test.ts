import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFeatureConfig } from '../../../src/infrastructure/index.js';
import { TestLifecycle } from '../../support/lifecycle.js';

let dir: string;
let lifecycle: TestLifecycle;
beforeEach(async () => {
  lifecycle = new TestLifecycle();
  dir = await lifecycle.temporaryDirectory('zk-feature-config-');
});
afterEach(async () => lifecycle.close());

const write = async (content: unknown): Promise<string> => {
  const path = join(dir, 'features.config.json');
  await writeFile(path, typeof content === 'string' ? content : JSON.stringify(content), 'utf8');
  return path;
};

describe('readFeatureConfig', () => {
  it('treats a missing file as catalog defaults', () => {
    expect(readFeatureConfig(join(dir, 'absent.json'))).toBeUndefined();
  });

  it('reads flags and disclosure-control params', async () => {
    const path = await write({
      version: 1,
      features: {
        auth: { enabled: true },
        'disclosure-control': { enabled: false, params: { thresholdStep: 25, minAnonymitySet: 50 } },
      },
    });
    expect(readFeatureConfig(path)).toEqual({
      overrides: { flags: { auth: true, 'disclosure-control': false } },
      disclosure: { thresholdStep: 25, minAnonymitySet: 50 },
    });
  });

  it('accepts an empty feature map', async () => {
    expect(readFeatureConfig(await write({ version: 1, features: {} }))).toEqual({ overrides: { flags: {} } });
  });

  const rejected: readonly (readonly [string, unknown, RegExp])[] = [
    ['corrupted JSON', '{ not json', /not valid JSON/],
    ['a non-object document', [], /top level must be an object/],
    ['an unsupported version', { version: 2, features: {} }, /UNSUPPORTED_VERSION/],
    ['a missing version', { features: {} }, /UNSUPPORTED_VERSION/],
    ['a missing features map', { version: 1 }, /"features" must be an object/],
    ['an unknown feature', { version: 1, features: { bogus: { enabled: true } } }, /UNKNOWN_FEATURE: bogus/],
    ['a non-boolean enabled', { version: 1, features: { auth: { enabled: 'yes' } } }, /needs a boolean "enabled"/],
    ['params on a flag without params', { version: 1, features: { auth: { enabled: true, params: {} } } }, /takes no params/],
    [
      'an unknown param',
      { version: 1, features: { 'disclosure-control': { enabled: true, params: { step: 1 } } } },
      /unknown param "step"/,
    ],
    [
      'a negative param',
      { version: 1, features: { 'disclosure-control': { enabled: true, params: { thresholdStep: -1 } } } },
      /non-negative integer/,
    ],
    [
      'a fractional param',
      { version: 1, features: { 'disclosure-control': { enabled: true, params: { minAnonymitySet: 1.5 } } } },
      /non-negative integer/,
    ],
  ];

  it.each(rejected)('fails fast on %s', async (_label, content, message) => {
    const path = await write(content);
    expect(() => readFeatureConfig(path)).toThrow(TypeError);
    expect(() => readFeatureConfig(path)).toThrow(message);
  });
});
