/**
 * The home tab opens at once (Mohamed, 20 Dec: the switch stuttered): the light part draws with the
 * tap, the heavy parts come in right after, each with the shield placeholder only if it is late.
 */
import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';
import { deferral, Deferred, LoadingSoon } from '../../src/ui/deferred';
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
    await renderWithApp(<LoadingSoon height={200} testID="wait" />);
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
