/**
 * YouTube's own player inside a page of the app (Android only). Absent on iOS, on the web and in tests, where
 * `VideoPlayerNative` is null and the video opens in YouTube instead.
 */
import type { ComponentType, Ref } from 'react';
import { Platform, type ViewProps } from 'react-native';
import { requireNativeView, requireOptionalNativeModule } from 'expo';

export interface VideoPlayerHandle {
  /** Back to the page from the full screen. */
  leaveFull(): Promise<void>;
}
export interface VideoPlayerNativeProps extends ViewProps {
  readonly ref?: Ref<VideoPlayerHandle>;
  /** The video's eleven letters. */
  readonly video: string;
  readonly onFull?: (e: { nativeEvent: { on: boolean } }) => void;
  /** The phone ended the player's own process: the page shows the picture again. */
  readonly onGone?: () => void;
}

const present = Platform.OS === 'android' && !!requireOptionalNativeModule('VideoPlayer');

export const VideoPlayerNative: ComponentType<VideoPlayerNativeProps> | null = present ? (requireNativeView<VideoPlayerNativeProps>('VideoPlayer') as ComponentType<VideoPlayerNativeProps>) : null;
