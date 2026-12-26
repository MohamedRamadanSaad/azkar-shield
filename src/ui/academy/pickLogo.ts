/** A picture of the phone's, as an academy's mark or on «حسابي»: made small here, so any photo is accepted and nothing large is sent. */
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const SIDE = 512;
const FACE = 480;

const pick = async (): Promise<string | null> => {
  const r = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true, multiple: false });
  return r.canceled ? null : r.assets[0].uri;
};
const webp = (base64: string | undefined) => (base64 ? `data:image/webp;base64,${base64}` : null);

/** As a data: address, or null when he backed out. A file that is not a picture throws. */
export async function pickLogo(): Promise<string | null> {
  const uri = await pick();
  if (!uri) return null;
  const whole = await ImageManipulator.manipulate(uri).renderAsync();
  const small = Math.max(whole.width, whole.height) <= SIDE ? whole : await ImageManipulator.manipulate(uri).resize(whole.width >= whole.height ? { width: SIDE } : { height: SIDE }).renderAsync();
  // WebP keeps a clear background, and a photo in it is a tenth of a PNG.
  return webp((await small.saveAsync({ format: SaveFormat.WEBP, compress: 0.9, base64: true })).base64);
}

/** The same for his own picture: the middle of it as a square, a little above centre where a face is. */
export async function pickPhoto(): Promise<string | null> {
  const uri = await pick();
  if (!uri) return null;
  const { width, height } = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(width, height);
  const square = ImageManipulator.manipulate(uri).crop({ originX: Math.round((width - side) / 2), originY: Math.round((height - side) / 3), width: side, height: side });
  const small = await square.resize({ width: Math.min(side, FACE) }).renderAsync();
  return webp((await small.saveAsync({ format: SaveFormat.WEBP, compress: 0.8, base64: true })).base64);
}
