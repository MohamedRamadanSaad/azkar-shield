/** Screen width and system text scale, in one place (and easy to set in tests). */
import { useWindowDimensions } from 'react-native';

export function useScreenSize(): { width: number; height: number; fontScale: number } {
  const { width, height, fontScale } = useWindowDimensions();
  return { width, height, fontScale: fontScale || 1 };
}
