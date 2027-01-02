/** The iPhone's home-screen widgets (ios/): absent on Android, whose widgets are react-native-android-widget's, and in tests. */
import type { ComponentType } from 'react';
import { Platform, type ViewProps } from 'react-native';
import { requireNativeView, requireOptionalNativeModule } from 'expo';

export type WidgetFamily = 'small' | 'medium' | 'large';
export interface HomeWidgets {
  sizes(): Partial<Record<WidgetFamily, readonly [number, number]>>;
  placed(): Promise<string[]>;
  write(name: string, json: string): Promise<boolean>;
  reload(): void;
}

export const homeWidgets: HomeWidgets | null = Platform.OS === 'ios' ? requireOptionalNativeModule<HomeWidgets>('HomeWidgets') : null;
/** A widget as the home screen draws it; `json` is one of its files with a single moment. */
export const HomeWidgetView: ComponentType<ViewProps & { readonly json: string }> | null = homeWidgets ? requireNativeView<ViewProps & { readonly json: string }>('HomeWidgets') : null;
