/**
 * The widget preview in Settings › «أدوات الشاشة الرئيسية» (Mohamed, 21 Dec 07:33: the transparency
 * control «sometimes didn't respond, and sometimes went the wrong way»).
 *
 * The library's WidgetPreview starts a native render for every change and keeps whichever finishes
 * last, so a quick «+ +» could end on an older picture: the newer opacity was saved and the widgets
 * on the home screen took it, but the preview showed the step before (or the one before that). Here
 * only the latest render is kept, the picture in place stays until the new one is ready (no blink),
 * and it is drawn over a sample home-screen backdrop so the background's transparency can be seen.
 */
import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { AndroidWidget } from 'react-native-android-widget/src/AndroidWidget';
import { buildWidgetTree } from 'react-native-android-widget/src/api/build-widget-tree';

import { HomeWidgetView } from '../../../modules/home-widgets';
import { IPHONE } from '../../phone';
import { useUi } from '../useUi';
import { widgetFile } from '../../services/iphoneWidgets';
import type { Snapshot } from '../../domain/snapshot';

type Render = (props: { width: number; height: number }) => JSX.Element;
type Picture = { base64Image: string };
export type CreatePreview = (tree: ReturnType<typeof buildWidgetTree>, width: number, height: number) => Promise<Picture>;

const nativePreview: CreatePreview = (tree, width, height) => AndroidWidget.createPreview(tree, width, height);

type Props = { renderWidget: Render; width: number; height: number; testID?: string; createPreview?: CreatePreview };

/** An iPhone draws its widgets itself (modules/home-widgets), and the preview is that same drawing. */
export function LiveWidgetPreview(props: Props) {
  return IPHONE ? <IphonePreview {...props} /> : <AndroidPreview {...props} />;
}

function IphonePreview({ renderWidget, width, height, testID }: Props) {
  const { lang } = useUi();
  const json = useMemo(() => {
    try {
      return widgetFile(() => renderWidget({ width, height }), [{ builtAtMs: 0, lang } as Snapshot], [width, height]);
    } catch {
      return null;
    }
  }, [renderWidget, width, height, lang]);
  return (
    <View testID={testID} style={[local.backdrop, { width: width + 16, height: height + 16 }]}>
      <View style={[local.glow, { width: height * 1.4, height: height * 1.4, borderRadius: height }]} />
      {json && HomeWidgetView ? <HomeWidgetView json={json} style={{ width, height }} /> : null}
    </View>
  );
}

function AndroidPreview({
  renderWidget,
  width,
  height,
  testID,
  createPreview = nativePreview,
}: Props) {
  const [picture, setPicture] = useState<string | null>(null);
  const latest = useRef(0);
  useEffect(() => {
    const id = ++latest.current;
    let tree: ReturnType<typeof buildWidgetTree>;
    try {
      tree = buildWidgetTree(renderWidget({ width, height }));
    } catch {
      return;
    }
    createPreview(tree, width, height)
      .then((p) => {
        // A render that a newer change overtook is dropped: the picture always shows the last choice.
        if (id === latest.current) setPicture(p.base64Image);
      })
      .catch(() => undefined);
  }, [renderWidget, width, height, createPreview]);

  return (
    <View testID={testID} style={[local.backdrop, { width: width + 16, height: height + 16 }]}>
      <View style={[local.glow, { width: height * 1.4, height: height * 1.4, borderRadius: height }]} />
      {picture ? (
        <Image testID={testID ? `${testID}-image` : undefined} source={{ uri: `data:image/png;base64,${picture}` }} style={{ width, height }} />
      ) : (
        <ActivityIndicator color="#FFFFFF" />
      )}
    </View>
  );
}

const local = StyleSheet.create({
  // A sample wallpaper behind the preview, like the home screen behind the real widget.
  backdrop: { alignItems: 'center', justifyContent: 'center', borderRadius: 22, overflow: 'hidden', backgroundColor: '#35604A' },
  glow: { position: 'absolute', top: -20, start: -30, backgroundColor: '#7FA86A', opacity: 0.55 },
});
