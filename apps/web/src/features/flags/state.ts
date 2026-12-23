import { atom, type Getter, useAtomValue } from 'jotai';
import type { FeatureFlags, FeatureName } from '@/domain';

/** Set once by the composition root (`main.tsx`) before the first render, like `containerAtom`. */
export const featuresAtom = atom<FeatureFlags | undefined>(undefined);

export const featuresOf = (get: Getter): FeatureFlags => {
  const flags = get(featuresAtom);
  if (!flags) throw new Error('Feature flag belum dipasang oleh composition root');
  return flags;
};

/** Whether `name` is on. Gating in JSX only: the server enforces every flag, so nothing here protects anything. */
export const useFeature = (name: FeatureName): boolean => {
  const flags = useAtomValue(featuresAtom);
  if (!flags) throw new Error('Feature flag belum dipasang oleh composition root');
  return flags[name];
};
