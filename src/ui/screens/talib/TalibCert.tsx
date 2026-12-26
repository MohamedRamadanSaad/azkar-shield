/** طالب العلم: the certificate, its veiled preview before the test, and its own page. */
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type HostInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { STAGE_SIZE, itemsOfStage } from '../../../domain/talib';
import { BottomSheet } from '../../components/BottomSheet';
import { Icon } from '../../components/Icon';
import { CERT_H, CERT_W, TalibCertificate } from '../../components/TalibCertificate';
import { opening, useTalib, type TalibHadith } from '../../talibData';
import { useUi } from '../../useUi';
import { GenderPick } from './TalibSetup';
import { styles } from './shared';
import { TALIB_COLORS as K } from './palette';
import { isRtl } from '../../../domain/types';

// ---------------------------------------------------------------- the certificate

/**
 * The certificate at the end of the road, before it is earned (Mohamed, 16 Dec): the real one
 * with this stage and the lessons taken so far, under a veil and a lock. No share or save here;
 * those come on its own page after the test is passed.
 */
export function CertPeek({ stage, items, onClose }: { stage: number; items: readonly TalibHadith[]; onClose: () => void }) {
  const { t, tokens: c, lang } = useUi();
  const v = useTalib();
  const { width, height, fontScale } = useWindowDimensions();
  // small enough that the title, the hint, the certificate and the button fit on most phones; the
  // hint comes first, so on the smallest only the picture scrolls
  const w = Math.max(170, Math.min(width - 40, 520, ((height - 360 * fontScale) * CERT_W) / CERT_H));
  const hadiths = Array.from({ length: STAGE_SIZE }, (_, i) => {
    const x = items[i];
    return x ? (x.kind === 'quran' ? x.lead : opening(x.matn, 34)) : '…';
  });
  return (
    <BottomSheet visible onClose={onClose} background={c.card} rtl={isRtl(lang)} testID="talib-cert-peek">
      <Text accessibilityRole="header" style={[styles.h2, styles.center, { color: c.ink }]}>{t.talib.certPeekTitle(v.stageTitle(stage))}</Text>
      <Text testID="talib-cert-peek-hint" style={[styles.body, styles.center, { color: c.muted }]}>{t.talib.certPeekHint}</Text>
      <ScrollView style={styles.peekScroll} contentContainerStyle={styles.peekBody}>
      <View testID="talib-cert-peek-arabic" style={[styles.peekFrame, { width: w, borderColor: c.line }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <TalibCertificate width={w} name={v.s.name.trim() || '—'} gender={v.s.gender} stage={stage} hadiths={hadiths} date={new Date()} score={0} total={STAGE_SIZE} no={0} />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.peekVeil]}>
          <View testID="talib-cert-lock" style={styles.lockBadge}>
            <Svg width={34} height={34} viewBox="0 0 24 24">
              <Path d="M6 10V8a6 6 0 0 1 12 0v2" fill="none" stroke={K.gold.certLight} strokeWidth={2.2} strokeLinecap="round" />
              <Path d="M5 10h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z" fill={K.gold.certLight} />
              <Path d="M12 14v3" stroke={K.gold.certInk} strokeWidth={2.2} strokeLinecap="round" />
            </Svg>
          </View>
        </View>
      </View>
      </ScrollView>
      <Pressable testID="talib-cert-peek-close" accessibilityRole="button" onPress={onClose} style={[styles.btn, { backgroundColor: c.accent }]}>
        <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.certPeekOk}</Text>
      </Pressable>
    </BottomSheet>
  );
}

export function TalibCert({ stage }: { stage: number }) {
  const { t, tokens: c } = useUi();
  const v = useTalib();
  const { width } = useWindowDimensions();
  const ref = useRef<HostInstance>(null);
  const cert = v.s.certs.find((x) => x.stage === stage);
  const [name, setName] = useState(v.s.name);
  const [busy, setBusy] = useState(false);
  if (!cert) return <Text style={[styles.body, styles.page, { color: c.muted }]}>{t.talib.noCerts}</Text>;
  const hadiths = itemsOfStage(v.s, stage).map((i) => v.byId(i.id)).filter((x): x is TalibHadith => !!x).map((x) => (x.kind === 'quran' ? x.lead : opening(x.matn, 34)));
  const [y, m, d] = cert.day.split('-').map(Number);
  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await captureRef(ref as never, { format: 'png', quality: 1, width: CERT_W, height: CERT_H, result: 'tmpfile' });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t.talib.shareCert });
    } catch {
      // Nothing to tell: the share sheet was closed or the phone has none.
    } finally {
      setBusy(false);
    }
  };
  return (
    <ScrollView testID="talib-cert" contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View testID="talib-cert-arabic" style={[styles.certFrame, { borderColor: c.line }]}>
        <TalibCertificate ref={ref} testID="talib-certificate" width={Math.min(width - 32, 560)} name={name.trim()} gender={v.s.gender} stage={stage} hadiths={hadiths} date={new Date(y, m - 1, d)} score={cert.score} total={cert.total} no={cert.no} />
      </View>
      <Text style={[styles.label, { color: c.ink }]}>{t.talib.certName}</Text>
      <TextInput
        testID="talib-cert-name"
        value={name}
        onChangeText={setName}
        onEndEditing={() => v.update((x) => ({ ...x, name: name.trim() }))}
        maxLength={60}
        placeholder={t.talib.namePlaceholder}
        placeholderTextColor={c.muted}
        accessibilityLabel={t.talib.certName}
        style={[styles.input, { color: c.ink, backgroundColor: c.card, borderColor: c.line }]}
      />
      <GenderPick value={v.s.gender} onChange={(g) => v.update((x) => ({ ...x, gender: g }))} />
      <Text testID="talib-share-hint" style={[styles.hint, styles.center, { color: c.muted }]}>{t.talib.shareHint}</Text>
      <Pressable
        testID="talib-share"
        accessibilityRole="button"
        onPress={() => {
          v.update((x) => ({ ...x, name: name.trim() }));
          void share();
        }}
        style={[styles.btn, { backgroundColor: c.accent }]}
      >
        <Icon name="share" size={18} color={c.onAccent} />
        <Text style={[styles.btnText, { color: c.onAccent }]}>{t.talib.shareCert}</Text>
      </Pressable>
    </ScrollView>
  );
}
