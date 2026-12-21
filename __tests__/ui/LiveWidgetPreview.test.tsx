/**
 * The Settings preview keeps only the latest render (Mohamed, 21 Dec 07:33): quick taps used to end on
 * an older picture when an earlier native render finished last.
 */
import { act, render, screen } from '@testing-library/react-native';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { LiveWidgetPreview, type CreatePreview } from '../../src/ui/components/LiveWidgetPreview';

const widget = (label: string) => () => (
  <FlexWidget style={{ width: 'match_parent', height: 'match_parent' }}>
    <TextWidget text={label} />
  </FlexWidget>
);

function deferredRenders() {
  const pending: { label: string; resolve: () => void }[] = [];
  const createPreview: CreatePreview = (tree) =>
    new Promise((resolve) => {
      const label = (tree.children?.[0]?.props as { text: string }).text;
      pending.push({ label, resolve: () => resolve({ base64Image: label }) });
    });
  return { pending, createPreview };
}

const shown = () => (screen.queryByTestId('p-image')?.props.source as { uri: string } | undefined)?.uri.replace('data:image/png;base64,', '') ?? null;

describe('LiveWidgetPreview', () => {
  it('shows the last change even when an older render finishes after it', async () => {
    const { pending, createPreview } = deferredRenders();
    const view = await render(<LiveWidgetPreview testID="p" renderWidget={widget('10%')} width={300} height={150} createPreview={createPreview} />);
    await view.rerender(<LiveWidgetPreview testID="p" renderWidget={widget('20%')} width={300} height={150} createPreview={createPreview} />);
    await view.rerender(<LiveWidgetPreview testID="p" renderWidget={widget('30%')} width={300} height={150} createPreview={createPreview} />);
    expect(pending.map((p) => p.label)).toEqual(['10%', '20%', '30%']);
    // The newest finishes first, the older ones after it: the picture stays on the newest.
    await act(async () => pending[2].resolve());
    expect(shown()).toBe('30%');
    await act(async () => pending[0].resolve());
    await act(async () => pending[1].resolve());
    expect(shown()).toBe('30%');
  });

  it('keeps the picture in place while the next one renders (no blink)', async () => {
    const { pending, createPreview } = deferredRenders();
    const view = await render(<LiveWidgetPreview testID="p" renderWidget={widget('a')} width={300} height={150} createPreview={createPreview} />);
    await act(async () => pending[0].resolve());
    await view.rerender(<LiveWidgetPreview testID="p" renderWidget={widget('b')} width={300} height={150} createPreview={createPreview} />);
    expect(shown()).toBe('a');
    await act(async () => pending[1].resolve());
    expect(shown()).toBe('b');
  });

  it('applies every quick change in order: each newest render wins', async () => {
    const { pending, createPreview } = deferredRenders();
    const view = await render(<LiveWidgetPreview testID="p" renderWidget={widget('0')} width={300} height={150} createPreview={createPreview} />);
    for (let i = 1; i <= 6; i++) await view.rerender(<LiveWidgetPreview testID="p" renderWidget={widget(String(i))} width={300} height={150} createPreview={createPreview} />);
    expect(pending).toHaveLength(7);
    // Finishing in reverse order still leaves the last one.
    for (let i = pending.length - 1; i >= 0; i--) await act(async () => pending[i].resolve());
    expect(shown()).toBe('6');
  });
});
