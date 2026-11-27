import { DEFAULT_SETTINGS } from '../../src/domain/settings';
import { EMPTY_PROGRESS } from '../../src/domain/progress';
import { EXPORT_REQUEST_URL, backupDays, importUrl, isExportRequest, makeBackup, readImportUrl } from '../../src/domain/backup';

const session = (day: string, kind: 'm' | 'e', done = 30) => ({ day, kind, done, total: 30, essentialDone: 8, taps: 400, completedAt: 1, doneMask: '1'.repeat(done) });

describe('data transfer link', () => {
  const stats = { sessions: [session('2026-11-20', 'm'), session('2026-11-20', 'e', 12), session('2026-11-21', 'm')], extras: { '2026-11-20': 33 } };
  const settings = { ...DEFAULT_SETTINGS, language: 'en' as const, countDirection: 'up' as const };

  it('round-trips settings, progress and statistics through the link', () => {
    const url = importUrl(makeBackup(settings, EMPTY_PROGRESS, stats, 1_700_000_000_000));
    expect(url.startsWith('muslimshield://import?d=')).toBe(true);
    const back = readImportUrl(url);
    expect(back).not.toBeNull();
    expect(back!.settings.language).toBe('en');
    expect(back!.settings.countDirection).toBe('up');
    expect(back!.stats.sessions).toHaveLength(3);
    expect(back!.stats.extras).toEqual({ '2026-11-20': 33 });
    expect(back!.at).toBe(1_700_000_000_000);
    expect(backupDays(back!)).toBe(2);
  });

  it('rejects other links and malformed data, and drops bad records', () => {
    expect(readImportUrl(null)).toBeNull();
    expect(readImportUrl('https://example.com/?d=1')).toBeNull();
    expect(readImportUrl('muslimshield://import')).toBeNull();
    expect(readImportUrl('muslimshield://import?d=%7Bnot-json')).toBeNull();
    expect(readImportUrl(`muslimshield://import?d=${encodeURIComponent(JSON.stringify({ app: 'other', v: 1 }))}`)).toBeNull();
    const dirty = { app: 'muslim-shield', v: 1, at: 5, settings: { language: 'xx' }, progress: 'junk', stats: { sessions: [session('bad', 'm'), { ...session('2026-11-22', 'e'), done: -1 }, session('2026-11-23', 'e')], extras: { nope: 4, '2026-11-23': 0, '2026-11-24': 7 } } };
    const back = readImportUrl(`muslimshield://import?d=${encodeURIComponent(JSON.stringify(dirty))}`)!;
    expect(back.settings.language).toBe(DEFAULT_SETTINGS.language);
    expect(back.progress).toEqual(EMPTY_PROGRESS);
    expect(back.stats.sessions.map((s) => s.day)).toEqual(['2026-11-23']);
    expect(back.stats.extras).toEqual({ '2026-11-24': 7 });
  });

  it('recognises the request sent to the earlier install', () => {
    expect(EXPORT_REQUEST_URL).toBe('azkarshieldlegacy://export');
    expect(isExportRequest('azkarshieldlegacy://export')).toBe(true);
    expect(isExportRequest('muslimshield://import?d=x')).toBe(false);
    expect(isExportRequest(undefined)).toBe(false);
  });
});
