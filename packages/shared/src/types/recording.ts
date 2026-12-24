import type { ConfigurationId } from './configuration.js';

/** Version of the recording file format (docs/ui/contract.md, "Format rekaman"). */
export const RECORDING_VERSION = 1;

/**
 * One captured run: exactly what the live stream carried, plus the summary. The scenario, event and summary
 * types come from each layer that reads or writes recordings.
 */
export interface Recording<Scenario, Event, Summary> {
  readonly version: typeof RECORDING_VERSION;
  readonly recordedAt: string;
  readonly configuration: ConfigurationId;
  readonly scenario: Scenario;
  readonly events: readonly Event[];
  readonly summary: Summary;
}

export interface RecordingIndexEntry {
  readonly file: string;
  readonly scenarioId: string;
  readonly configuration: ConfigurationId;
  readonly recordedAt: string;
}

export interface RecordingIndex {
  readonly version: typeof RECORDING_VERSION;
  readonly recordings: readonly RecordingIndexEntry[];
}
