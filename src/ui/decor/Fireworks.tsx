/** The fireworks: the phone's own drawing, or nothing where it has none. */
import { memo } from 'react';
import { StyleSheet } from 'react-native';
import { SkyFireworksNative } from '../../../modules/sky-fireworks';
import type { Burst } from '../../domain/fireworks';

export const Fireworks = memo(function Fireworks({ plan }: { plan: readonly Burst[] }) {
  return SkyFireworksNative ? <SkyFireworksNative pointerEvents="none" plan={plan} style={StyleSheet.absoluteFill} /> : null;
});
