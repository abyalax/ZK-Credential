import { makeResolveFeatures } from '../../../application/index.js';
import { enabledFeatures } from '../../../domain/index.js';
import { featureSetView } from '../../presenters/index.js';
import { printJson } from '../context.js';
import type { Command } from './types.js';

/**
 * Core command (no flag): it reports the feature set the process resolved at startup, with the
 * source of every value. `--assert-core` is the guard for measurement runs (docs/architecture/feature-flag.md, section 9).
 */
export const features: Command = {
  name: 'features',
  description: 'Show the resolved feature flags and their source: [--assert-core]',
  run: (args, context, io) => {
    const view = makeResolveFeatures({ features: context.features })();
    if (args.flags.has('assert-core')) {
      const active = enabledFeatures(context.features);
      if (active.length > 0) {
        io.stderr(`MEASUREMENT_PROFILE_VIOLATION: optional features enabled: ${active.join(', ')}`);
        return Promise.resolve(1);
      }
    }
    printJson(io, featureSetView(view));
    return Promise.resolve(0);
  },
};
