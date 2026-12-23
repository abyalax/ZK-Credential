/** Configuration ids of the P6 evaluation: baseline A, SD-JWT baseline SD, and the B ablation ladder. */
export const CONFIGURATION_IDS = ['A', 'B1', 'B2', 'B3', 'B4', 'SD'] as const;
export type ConfigurationId = (typeof CONFIGURATION_IDS)[number];
