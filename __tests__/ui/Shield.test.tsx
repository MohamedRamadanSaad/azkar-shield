import { render, screen } from '@testing-library/react-native';
import { EMERALD, SHIELD_PATH, SHIELD_RIM, fillLevel, glassOpacity, wavePath } from '../../src/art/shield';
import { Shield } from '../../src/ui/components/Shield';

describe('Shield', () => {
  it('lights the icon\'s emerald shield up to the level and writes the label', async () => {
    const view = await render(<Shield percent={40} label="٤٠٪" a11yLabel="٤٠ في المئة" idPrefix="t" />);
    const shield = screen.getByTestId('shield');
    expect(shield.props.accessibilityLabel).toBe('٤٠ في المئة');
    // Under test the surface rests, so the water is the still wave at the level.
    const water = screen.getByTestId('shield-water');
    expect(water.props.d.startsWith(wavePath(fillLevel(40), 0, 0).slice(0, 12))).toBe(true);
    // The lighter facet's gradient; the darker one draws the same water through the right half.
    expect(water.props.fill).toEqual(expect.objectContaining({ brushRef: 't-left' }));
    // Twice: the dark halo and the white face.
    expect(JSON.stringify(view.toJSON()).match(/٤٠٪/g)).toHaveLength(2);
    expect(screen.getByTestId('shield-label')).toBeTruthy();
  });

  it('shows only the unlit shield at zero, tinted by the background tone', async () => {
    const dark = await render(<Shield percent={0} label="٠٪" />);
    expect(screen.queryByTestId('shield-water')).toBeNull();
    const json = JSON.stringify(dark.toJSON());
    expect(json).toContain(SHIELD_PATH);
    expect(json).toContain(SHIELD_RIM);
    expect(json).toContain(`"fillOpacity":${glassOpacity('dark')}`);
    await dark.unmount();

    const light = await render(<Shield percent={0} label="٠٪" tone="light" />);
    expect(JSON.stringify(light.toJSON())).toContain(`"fillOpacity":${glassOpacity('light')}`);
    expect(EMERALD.glass).toMatch(/^#[0-9A-F]{6}$/);
  });
});
