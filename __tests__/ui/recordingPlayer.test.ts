import { releasePlayer } from '../../src/ui/mushaf/tasmee/useRecordingPlayer';

describe('releasePlayer (the tasmee recording player)', () => {
  it('pauses, frees and forgets the player', () => {
    const pl = { pause: jest.fn(), remove: jest.fn() };
    const ref = { current: pl as never };
    releasePlayer(ref);
    expect(pl.pause).toHaveBeenCalled();
    expect(pl.remove).toHaveBeenCalled();
    expect(ref.current).toBeNull();
  });
  it('does nothing without a player, and survives one already gone', () => {
    const empty = { current: null };
    expect(() => releasePlayer(empty)).not.toThrow();
    const gone = { current: { pause: () => { throw new Error('gone'); }, remove: jest.fn() } as never };
    expect(() => releasePlayer(gone)).not.toThrow();
    expect(gone.current).toBeNull();
  });
});
