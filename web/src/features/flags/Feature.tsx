import type { ReactNode } from 'react';
import type { FeatureName } from '@/domain';
import { useFeature } from './state';

interface FeatureProps {
  readonly name: FeatureName;
  readonly children: ReactNode;
  /** Rendered instead of `children` when the feature is off. */
  readonly fallback?: ReactNode;
}

/** `<Feature name="simulation">…</Feature>`: renders `children` only when the feature is on. */
export function Feature({ name, children, fallback = null }: FeatureProps) {
  return useFeature(name) ? children : fallback;
}
