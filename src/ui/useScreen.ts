/** Screen width and system text scale, in one place (and easy to set in tests). */
import { useWindowDimensions } from 'react-native';

export function useScreenSize(): { width: number; fontScale: number } {
  const { width, fontScale } = useWindowDimensions();
  return { width, fontScale: fontScale || 1 };
}
