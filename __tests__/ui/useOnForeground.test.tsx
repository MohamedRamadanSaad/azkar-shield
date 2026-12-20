/** The shared foreground hook: latest callback, only on «active», unsubscribes on unmount. */
import { render } from '@testing-library/react-native';
import { AppState, Text } from 'react-native';
import { useOnForeground } from '../../src/ui/useOnForeground';

function Probe({ cb }: { cb: () => void }) {
  useOnForeground(cb);
  return <Text>probe</Text>;
}

describe('useOnForeground', () => {
  it('calls the latest callback when the app becomes active, and only then', async () => {
    let handler: ((s: string) => void) | undefined;
    const remove = jest.fn();
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, h: (s: string) => void) => {
      handler = h;
      return { remove };
    }) as never);
    const first = jest.fn();
    const second = jest.fn();
    const view = await render(<Probe cb={first} />);
    await view.rerender(<Probe cb={second} />);
    handler?.('background');
    handler?.('active');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledTimes(1);
    await view.unmount();
    expect(remove).toHaveBeenCalled();
    spy.mockRestore();
  });
});
