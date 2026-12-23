import {
  CONFIGURATION_IDS,
  type ConfigurationId,
  listScenarios,
  resolveScenario,
} from '@zk-credential/core/src/application/index.js';
import { asVerifierId } from '@zk-credential/core/src/domain/index.js';
import { challengeListingView, credentialView, issuerView } from '@zk-credential/server/src/presenters/index.js';
import { CliError, requireFlag } from '../../args.js';
import { loadHolderKeys, printJson, withContainer } from '../../context.js';
import type { Command } from './types.js';

const parseConfiguration = (text: string): ConfigurationId => {
  if (!(CONFIGURATION_IDS as readonly string[]).includes(text))
    throw new CliError(`--configuration must be one of ${CONFIGURATION_IDS.join(', ')}`);
  return text as ConfigurationId;
};

export const issuerInfo: Command = {
  name: 'issuer-info',
  description: 'Show the configured issuer and whether the on-chain registry trusts it',
  run: (_args, context, io) =>
    withContainer(context, async (container) => {
      printJson(io, issuerView(await container.getIssuerProfile()));
      return 0;
    }),
};

export const credentials: Command = {
  name: 'credentials',
  description: 'List stored credentials without the issuer signature: [--mine]',
  run: async (args, context, io) => {
    const stored = await context.openReadSlice().listCredentials();
    // Same filter as `GET /api/holder/credentials`: only credentials bound to the key in holder.json.
    const holderKey = args.flags.has('mine') ? (await loadHolderKeys(context)).publicKey : undefined;
    const visible = holderKey ? stored.filter(({ credential }) => credential.holderPublicKey === holderKey) : stored;
    printJson(io, visible.map(credentialView));
    return 0;
  },
};

export const challenges: Command = {
  name: 'challenges',
  description: 'Verifier: list challenges, newest first, with status: [--verifier-id]',
  run: async (args, context, io) => {
    const verifierId = args.flags.get('verifier-id');
    const listed = await context.openReadSlice().listChallenges(verifierId ? { verifierId: asVerifierId(verifierId) } : {});
    printJson(io, listed.map(challengeListingView));
    return 0;
  },
};

export const scenarios: Command = {
  name: 'scenarios',
  feature: 'simulation',
  description: 'List simulation scenarios: [--configuration A|SD|B1|B2|B3|B4]',
  run: (args, _context, io) => {
    const configuration = args.flags.has('configuration') ? parseConfiguration(requireFlag(args, 'configuration')) : undefined;
    const catalog = listScenarios();
    printJson(
      io,
      configuration
        ? catalog.filter(({ applicableConfigurations }) => applicableConfigurations.includes(configuration))
        : catalog,
    );
    return Promise.resolve(0);
  },
};

export const run: Command = {
  name: 'run',
  feature: 'simulation',
  description: 'Run one scenario and stream NDJSON events: --configuration --scenario',
  run: (args, context, io) => {
    const configuration = parseConfiguration(requireFlag(args, 'configuration'));
    const resolved = resolveScenario(requireFlag(args, 'scenario'), configuration);
    // Resolved before the container opens, so an unknown scenario never needs the chain.
    if (!resolved.ok) throw new CliError(`Operation failed: ${resolved.error}`);
    return withContainer(context, async (container) => {
      const summary = await container.runScenario({
        // One run per process, so a fixed id is enough.
        runId: 'r1',
        configuration,
        scenario: resolved.value,
        emit: (event) => io.stdout(JSON.stringify(event)),
      });
      io.stdout(JSON.stringify(summary));
      return 0;
    });
  },
};
