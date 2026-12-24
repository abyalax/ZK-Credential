import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createDiplomaServices } from '@zk-credential/server/src/composition/diploma.js';
import { createApp } from '@zk-credential/server/src/http/index.js';

import { expect, it } from 'vitest';
import { issueDiplomaFixture } from '../../support/diploma-fixture.js';
import { createSimulationServices } from '../../support/simulation-services.js';

it('downloads a diploma over HTTP and verifies the uploaded PDF', async () => {
  const stateDir = await mkdtemp(join(tmpdir(), 'zk-diploma-'));
  const { issuer, issuers, credentials, issued } = await issueDiplomaFixture('S.Kom.');
  const { services, features } = createSimulationServices({
    diplomas: createDiplomaServices({ stateDir, issuer, issuers, credentials }),
  });
  const { app } = await createApp({ services, features });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  try {
    const download = await fetch(`${base}/issuer/credentials/${issued.credential.id}/diploma`);
    const file = (await download.json()) as { value: { pdfBase64: string } };
    const response = await fetch(`${base}/verifier/diplomas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pdfBase64: file.value.pdfBase64 }),
    });
    expect(await response.json()).toMatchObject({ valid: true, fullName: 'Test Student', gpa: 375 });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(stateDir, { recursive: true, force: true });
  }
}, 30_000);
