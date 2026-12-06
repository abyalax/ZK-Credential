import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { defaultFeatureSet } from '../../src/domain/feature/index.js';
import { type CliContext, runCli } from '../../src/interfaces/cli/index.js';
import type { Container } from '../../src/interfaces/composition/index.js';
import { createApp } from '../../src/interfaces/http/index.js';
import { createSimulationServices, simulationHolder } from '../support/simulation-services.js';

/**
 * T4 (docs/architecture/cli-first.md, section 8): each operation runs through `runCli` and through the
 * HTTP app on identical in-memory fakes, and the presenter output is compared after dropping volatile fields.
 */

const VOLATILE = new Set(['id', 'credentialId', 'issuedAt', 'expiresAt', 'durationMs', 'at', 'runId', 'totalMs']);

const stable = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stable);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !VOLATILE.has(key))
      .map(([key, entry]) => [key, stable(entry)]),
  );
};

const student = { studentNumber: '2210001', fullName: 'Ayu Lestari', degree: 'S.Kom.', graduationDate: '2026-08-20', gpa: 375 };
const VERIFIER = 'verifier-a';

let stateDir: string;
let server: Server;
let base: string;
let context: CliContext;
let runs: { idle: () => Promise<void> };

const http = async <T = unknown>(method: string, path: string, body?: unknown): Promise<T> => {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return (await response.json()) as T;
};

const cli = async (...argv: string[]): Promise<{ code: number; lines: string[]; json: unknown }> => {
  const lines: string[] = [];
  const code = await runCli(argv, { stdout: (text) => lines.push(text), stderr: () => undefined }, context);
  const joined = lines.join('\n');
  return {
    code,
    lines,
    json: lines.length === 1 || joined.startsWith('{\n') || joined.startsWith('[') ? JSON.parse(joined) : undefined,
  };
};

beforeAll(async () => {
  const httpSide = createSimulationServices();
  const { app, runs: registry } = await createApp({
    services: httpSide.services,
    features: httpSide.features,
    logger: { error: () => undefined },
  });
  runs = registry;
  server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const cliSide = createSimulationServices().services;
  stateDir = await mkdtemp(join(tmpdir(), 'zk-parity-'));
  await writeFile(join(stateDir, 'holder.json'), JSON.stringify(simulationHolder), 'utf8');
  context = {
    stateDir,
    features: defaultFeatureSet(),
    runBench: async () => 0,
    openReadSlice: () => cliSide,
    openContainer: async () => ({ ...cliSide, close: async () => undefined }) as unknown as Container,
    openIdentityContainer: async () => undefined,
  };
});

afterAll(async () => {
  await runs.idle();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await rm(stateDir, { recursive: true, force: true });
});

let proofFile = '';
let challengeValue = '';

describe('issuer and credentials: CLI and HTTP agree', () => {
  it('issuer.profile', async () => {
    expect((await cli('issuer-info')).json).toEqual(await http('GET', '/api/issuer'));
  });

  it('credential.issue and the two credential listings', async () => {
    const viaHttp = await http<{ ok: boolean; value: unknown }>('POST', '/api/issuer/credentials', student);
    const viaCli = await cli(
      'issue',
      '--student-number=2210001',
      '--name=Ayu Lestari',
      '--degree=S.Kom.',
      '--graduation-date=2026-08-20',
      '--gpa=3.75',
    );
    expect(viaCli.code).toBe(0);
    const { credentialId, ...cliView } = viaCli.json as Record<string, unknown>;
    expect(credentialId).toBe(cliView.id);
    expect(stable(cliView)).toEqual(stable(viaHttp.value));
    expect(JSON.stringify(viaCli.json)).not.toContain('signature');

    const issued = await http('GET', '/api/issuer/credentials');
    expect(stable((await cli('credentials')).json)).toEqual(stable(issued));
    const held = await http('GET', '/api/holder/credentials');
    expect(stable((await cli('credentials', '--mine')).json)).toEqual(stable(held));
  });
});

describe('challenges: CLI and HTTP agree', () => {
  it('challenge.issue and challenge.list', async () => {
    const viaHttp = await http<{ value: string }>('POST', '/api/verifier/challenges', { verifierId: VERIFIER, ttlMs: 60_000 });
    const viaCli = await cli('challenge', `--verifier-id=${VERIFIER}`, '--ttl-ms=60000');
    expect(stable(viaCli.json)).toEqual(stable(viaHttp));
    challengeValue = viaHttp.value;
    expect((viaCli.json as { value: string }).value).toBe(challengeValue);

    expect(stable((await cli('challenges')).json)).toEqual(stable(await http('GET', '/api/verifier/challenges')));
    expect((await cli('challenges', '--verifier-id=nobody')).json).toEqual([]);
  });
});

describe('proof and verification: CLI and HTTP agree', () => {
  it('proof.create and verification.run', async () => {
    const credential = (await http<{ id: string }[]>('GET', '/api/holder/credentials'))[0];
    const body = { credentialId: credential?.id, challenge: challengeValue, verifierId: VERIFIER, threshold: 300 };
    const viaHttp = await http<{ ok: boolean; value: { payload: string; publicSignals: unknown; sizeBytes: number } }>(
      'POST',
      '/api/holder/proofs',
      body,
    );
    proofFile = join(stateDir, 'proof.json');
    const viaCli = await cli(
      'prove',
      `--credential-id=${credential?.id}`,
      `--challenge=${challengeValue}`,
      `--verifier-id=${VERIFIER}`,
      '--threshold=3.00',
      `--out=${proofFile}`,
    );
    expect(viaCli.code).toBe(0);
    expect(viaCli.json).toMatchObject({
      publicSignals: viaHttp.value.publicSignals,
      sizeBytes: viaHttp.value.sizeBytes,
    });
    expect(JSON.stringify(viaCli.json)).not.toContain('privateKey');

    const verified = await http('POST', '/api/verifier/verifications', {
      proof: { payload: viaHttp.value.payload, publicSignals: viaHttp.value.publicSignals },
      verifierId: VERIFIER,
      requiredThreshold: 300,
    });
    // The CLI side has its own store, so its copy of the same challenge is still unused and the proof is accepted.
    const viaCliVerify = await cli('verify', `--proof=${proofFile}`, `--verifier-id=${VERIFIER}`, '--threshold=3.00');
    expect(verified).toMatchObject({ accepted: true, stage: 'verify', reason: 'ACCEPTED' });
    expect(viaCliVerify.code).toBe(0);
    expect(viaCliVerify.json).toMatchObject({ accepted: true, stage: 'verify', reason: 'ACCEPTED' });
  });
});

describe('scenarios: CLI and HTTP agree', () => {
  it('scenario.list', async () => {
    expect((await cli('scenarios')).json).toEqual(await http('GET', '/api/scenarios'));
    const served = (await cli('scenarios', '--configuration=B4')).json as { applicableConfigurations: string[] }[];
    expect(served.length).toBeGreaterThan(0);
    expect(served.every((scenario) => scenario.applicableConfigurations.includes('B4'))).toBe(true);
  });

  it('scenario.run streams the same events and summary', async () => {
    const { runId } = await http<{ runId: string }>('POST', '/api/runs', { configuration: 'B4', scenarioId: 'valid-accepted' });
    const stream = await (await fetch(`${base}/api/runs/${runId}/events`)).text();
    const parsed = stream
      .split('\n\n')
      .filter((chunk) => chunk.includes('data: '))
      .map((chunk) => ({
        summary: chunk.startsWith('event: run.completed'),
        data: JSON.parse(chunk.slice(chunk.indexOf('data: ') + 6)) as unknown,
      }));

    const viaCli = await cli('run', '--configuration=B4', '--scenario=valid-accepted');
    expect(viaCli.code).toBe(0);
    const cliLines = viaCli.lines.map((line) => JSON.parse(line) as unknown);
    expect(stable(cliLines.slice(0, -1))).toEqual(stable(parsed.filter((item) => !item.summary).map((item) => item.data)));
    expect(stable(cliLines.at(-1))).toEqual(stable(parsed.find((item) => item.summary)?.data));
  });
});
