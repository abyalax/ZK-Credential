/**
 * Plain data shapes shared by the domain, the server, the scripts and the web client. The web client
 * reaches them through the core package, which keeps its domain layer free of other packages.
 */

export type { ConfigurationId } from '@zk-credential/shared/src/types/configuration.js';
export { CONFIGURATION_IDS } from '@zk-credential/shared/src/types/configuration.js';
export type { CredentialAttributes, CredentialFields } from '@zk-credential/shared/src/types/credential-fields.js';
export type { Recording, RecordingIndex, RecordingIndexEntry } from '@zk-credential/shared/src/types/recording.js';
export { RECORDING_VERSION } from '@zk-credential/shared/src/types/recording.js';
export type {
  ScenarioCategory,
  ScenarioInfo,
  ScenarioKind,
  VariantName,
} from '@zk-credential/shared/src/types/scenario.js';
