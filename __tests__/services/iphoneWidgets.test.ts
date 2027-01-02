import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { IPHONE_SIZES, IPHONE_WIDGETS, widgetMoments, writeIphoneWidgets } from '../../src/services/iphoneWidgets';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const NOW = new Date(2026, 10, 19, 9);
const native = (placed: string[]) => {
  const files = new Map<string, { w: number; h: number; svgs: string[]; digits: string; entries: { at: number; tree: { props: Record<string, unknown> } }[] }>();
  return { files, reloads: 0, sizes: () => ({ medium: [364, 170] as const }), placed: async () => placed, write: async (n: string, j: string) => (files.set(n, JSON.parse(j)), true), reload() { this.reloads += 1; } };
};
const load = async () => [DEFAULT_SETTINGS, EMPTY_PROGRESS, null] as const;

describe('the home-screen widgets of an iPhone', () => {
  it('has a moment for every prayer of five days, in order', () => {
    const m = widgetMoments(NOW, DEFAULT_SETTINGS, EMPTY_PROGRESS);
    const at = m.map((s) => s.builtAtMs!);
    expect(at[0]).toBe(NOW.getTime());
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at[at.length - 1]).toBeGreaterThan(NOW.getTime() + 4.5 * 86_400_000);
    // At each moment, the prayer named as the next is still to come, until the moment after it.
    m.forEach((s, i) => expect(s.next.atMs).toBeGreaterThanOrEqual(at[i + 1] ?? 0));
    expect(m.length).toBeLessThan(160);
  });

  it('writes every widget, at the size the phone gives, with the days ahead for those on the home screen', async () => {
    const n = native(['PrayerWide-medium']);
    await writeIphoneWidgets(NOW, n, load);
    expect([...n.files.keys()].sort()).toEqual(Object.entries(IPHONE_WIDGETS).flatMap(([k, f]) => f.map((x) => `${k}-${x}`)).sort());
    const wide = n.files.get('PrayerWide-medium')!;
    expect([wide.w, wide.h, wide.digits]).toEqual([364, 170, 'ar_SA@numbers=arab']);
    expect(wide.entries.length).toBeGreaterThan(30);
    expect(new Set(wide.svgs).size).toBe(wide.svgs.length);
    expect(JSON.stringify(wide.entries)).not.toContain('<svg');
    const shield = n.files.get('AzkarShield-small')!;
    expect([shield.w, shield.h]).toEqual(IPHONE_SIZES.small);
    expect(shield.entries).toHaveLength(1);
    expect(n.reloads).toBe(1);
  });

  it('leaves the writing to the newer one when something changes meanwhile', async () => {
    const a = native([]);
    const b = native([]);
    await Promise.all([writeIphoneWidgets(NOW, a, load), writeIphoneWidgets(NOW, b, load)]);
    expect([a.reloads, b.reloads]).toEqual([0, 1]);
  });

  it('offers on the phone the same widgets the app writes', () => {
    const swift = readFileSync(join(__dirname, '../../modules/home-widgets/ios/Extension/HomeWidgets.swift'), 'utf8');
    for (const [k, f] of Object.entries(IPHONE_WIDGETS)) expect(swift).toMatch(new RegExp(`made\\("${k}", .*\\[${f.map((x) => `.system${x[0].toUpperCase()}${x.slice(1)}`).join(', ')}\\]\\)`));
  });
});
