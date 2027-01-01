/**
 * Fireworks drawn by the phone itself (Android only). Absent on iOS and in tests, where `SkyFireworksNative` is null and the
 * celebration has its bunting alone.
 */
import type { ComponentType } from 'react';
import { Platform, type ViewProps } from 'react-native';
import { requireNativeView, requireOptionalNativeModule } from 'expo';

export interface SkyBurst {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly kind: string;
  readonly a: string;
  readonly b: string;
  readonly r: number;
  readonly s: number;
}
export interface SkyFireworksNativeProps extends ViewProps {
  /** The show; it begins when this is given, and another begins it again. */
  readonly plan: readonly SkyBurst[];
}

const present = Platform.OS === 'android' && !!requireOptionalNativeModule('SkyFireworks');

export const SkyFireworksNative: ComponentType<SkyFireworksNativeProps> | null = present ? (requireNativeView<SkyFireworksNativeProps>('SkyFireworks') as ComponentType<SkyFireworksNativeProps>) : null;
