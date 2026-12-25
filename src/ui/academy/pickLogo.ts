/** A picture of the phone's as an academy's mark: made small here, so any photo is accepted and nothing large is sent. */
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const SIDE = 512;

/** As a data: address, or null when he backed out. A file that is not a picture throws. */
export async function pickLogo(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true, multiple: false });
  if (r.canceled) return null;
  const { uri } = r.assets[0];
  const whole = await ImageManipulator.manipulate(uri).renderAsync();
  const small = Math.max(whole.width, whole.height) <= SIDE ? whole : await ImageManipulator.manipulate(uri).resize(whole.width >= whole.height ? { width: SIDE } : { height: SIDE }).renderAsync();
  // WebP keeps a clear background, and a photo in it is a tenth of a PNG.
  const out = await small.saveAsync({ format: SaveFormat.WEBP, compress: 0.9, base64: true });
  return out.base64 ? `data:image/webp;base64,${out.base64}` : null;
}
