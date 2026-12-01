/**
 * The mushaf's pages swiped like a book on the phone: Android's own pager laid
 * out right to left, so page 1 is on the right and the next page comes from the
 * left whatever the app's direction. (A horizontal list in a forced-RTL app
 * scrolled to mirrored offsets on Android and showed an empty page.)
 * Only the open page and its neighbours are drawn; the rest are empty.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import PagerView from 'react-native-pager-view';

export interface BookPagerProps {
  readonly page: number;
  readonly count: number;
  readonly renderPage: (n: number) => ReactNode;
  readonly onPage: (n: number) => void;
  readonly goTo?: { readonly page: number; readonly at: number } | null;
}

export function BookPager({ page, count, renderPage, onPage, goTo }: BookPagerProps) {
  const ref = useRef<PagerView>(null);
  const [cur, setCur] = useState(page);
  useEffect(() => {
    if (goTo) ref.current?.setPage(goTo.page - 1);
  }, [goTo]);
  return (
    <PagerView
      ref={ref}
      testID="mushaf-pager"
      style={styles.fill}
      initialPage={page - 1}
      layoutDirection="rtl"
      offscreenPageLimit={1}
      onPageSelected={(e) => {
        const n = e.nativeEvent.position + 1;
        setCur(n);
        onPage(n);
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i + 1} collapsable={false} style={styles.fill}>
          {Math.abs(i + 1 - cur) <= 1 ? renderPage(i + 1) : null}
        </View>
      ))}
    </PagerView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
