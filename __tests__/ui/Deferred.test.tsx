/**
 * The home tab opens at once (Mohamed, 20 Dec: the switch stuttered): the light part draws with the
 * tap, the heavy parts come in right after, each with the shield placeholder only if it is late.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';
import { deferral, Deferred } from '../../src/ui/deferred';
import { Heavy, LoadingMarkSoon } from '../../src/ui/heavy';
import { HADEETHENC } from '../../src/data/hadeethencMeta';
import { Loading } from '../../src/ui/components/Loading';
import { HomeScreen } from '../../src/ui/screens/HomeScreen';
import { renderWithApp } from '../helpers';

const home = <HomeScreen onOpenAzkar={jest.fn()} onOpenSection={jest.fn()} onOpenQuran={jest.fn()} onOpenTalib={jest.fn()} onOpenWird={jest.fn()} onOpenCalendar={jest.fn()} onOpenSettings={jest.fn()} />;

describe('a page that opens at once', () => {
  beforeEach(() => {
    deferral.on = true;
    jest.useFakeTimers();
  });
  afterEach(() => {
    deferral.on = false;
    jest.useRealTimers();
  });

  it('draws the next prayer and the times with the tap, and the heavy sections right after', async () => {
    await renderWithApp(home);
    // The first draw: the light part only, and no placeholder yet (it would only flash).
    expect(screen.getByTestId('next-card')).toBeTruthy();
    expect(screen.getByTestId('prayer-row-fajr')).toBeTruthy();
    expect(screen.queryByTestId('open-morning')).toBeNull();
    expect(screen.queryByTestId('shield-card')).toBeNull();
    expect(screen.queryByTestId('home-loading-shield')).toBeNull();
    // A moment later, while the sections come in one a frame, a late one shows the shield placeholder.
    await act(async () => {
      jest.advanceTimersByTime(130);
    });
    for (let i = 0; i < 30; i++) {
      await act(async () => {
        jest.advanceTimersByTime(16);
      });
    }
    expect(screen.getByTestId('open-morning')).toBeTruthy();
    expect(screen.getByTestId('home-tile-hisn')).toBeTruthy();
    expect(screen.getByTestId('shield-card')).toBeTruthy();
    expect(screen.queryByTestId(/^home-loading-/)).toBeNull();
  });

  it('a page of large data shows its mark with the tap, then reads the data (Mohamed, 27 Dec)', async () => {
    let read = false;
    const load = jest.fn(() => {
      read = true;
    });
    await renderWithApp(<Heavy icon="hadith" ready={() => read} load={load}><Text>page</Text></Heavy>);
    expect(screen.getByTestId('loading-mark')).toBeTruthy();
    expect(load).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.getByText('page')).toBeTruthy();
    expect(screen.queryByTestId('loading-mark')).toBeNull();
  });

  it('shows no placeholder for a part ready at once', async () => {
    await render(
      <>
        <Deferred ready height={100} testID="ph">
          <Text>ready</Text>
        </Deferred>
      </>,
    );
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(screen.getByText('ready')).toBeTruthy();
    expect(screen.queryByTestId('ph')).toBeNull();
  });

  it('shows the placeholder for a real wait only after a short moment', async () => {
    await renderWithApp(<LoadingMarkSoon icon="quran" testID="wait" />);
    expect(screen.queryByTestId('wait')).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(130);
    });
    expect(screen.getByTestId('wait')).toBeTruthy();
  });
});

describe('the placeholder', () => {
  it('holds the shield and stays still under reduced motion', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await renderWithApp(<Loading height={120} testID="ph" />);
    await act(async () => {});
    const box = screen.getByTestId('ph');
    expect(box.props.accessibilityRole).toBe('progressbar');
    expect(box.props.accessibilityLabel).toBe('جارٍ التحميل');
    // Only the shield inside, no moving band.
    expect(box.props.children.filter(Boolean)).toHaveLength(1);
    spy.mockRestore();
  });
});

describe('the tests elsewhere', () => {
  it('see a page complete at once (deferral off)', async () => {
    expect(deferral.on).toBe(false);
    await renderWithApp(home);
    expect(screen.getByTestId('shield-card')).toBeTruthy();
    expect(screen.queryByTestId(/^home-loading-/)).toBeNull();
  });
});

describe('the app’s start', () => {
  // The files App.tsx imports, and theirs: each is read before the first screen.
  const root = join(__dirname, '../..');
  const reached = () => {
    const seen = new Set<string>();
    const walk = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      if (!/\.tsx?$/.test(file)) return;
      for (const m of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(type\s+)?([^;]*?)from\s+'(\.[^']+)'/gm)) {
        if (m[1] || /^\{(\s*type [^,}]+,?)+\s*\}\s*$/.test(m[2])) continue;
        const at = join(dirname(file), m[3]);
        const found = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((e) => at + e).find((f) => existsSync(f) && statSync(f).isFile());
        if (found) walk(found);
      }
    };
    walk(join(root, 'App.tsx'));
    return [...seen].map((f) => f.slice(root.length + 1));
  };

  it('reads none of the big texts: they wait for their pages', () => {
    const files = reached();
    expect(files.length).toBeGreaterThan(300);
    expect(files.filter((f) => /data\/(hadeethenc(\.\w+)?|riyadh(\.en|Ur)?|hisn\.ur)\.ts$/.test(f))).toEqual([]);
    expect(files.filter((f) => statSync(join(root, f)).size > 250_000)).toEqual([]);
  });

  it('the sources page names the version of the hadiths the app holds', () => {
    const line = readFileSync(join(root, 'src/data/hadeethenc.ts'), 'utf8').slice(0, 2000).match(/HADEETHENC = (\{[^}]*\})/)![1];
    expect(HADEETHENC).toEqual(JSON.parse(line));
  });
});
