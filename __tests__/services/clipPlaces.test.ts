/** Where he stopped in each long clip: kept on the phone, and never for a short one. */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'clips.places.v1';
const kept = async () => (await new Promise((r) => setTimeout(r, 5)), JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}'));
const fresh = () => {
  let mod!: typeof import('../../src/services/clipPlaces');
  jest.isolateModules(() => {
    mod = require('../../src/services/clipPlaces');
  });
  return mod.clipPlaces;
};
beforeEach(() => AsyncStorage.clear());

it('is written when he stops, and read at the next opening', async () => {
  const a = fresh();
  a.keep('short', 60, 68, true);
  a.keep('long', 5, 1484, true);
  expect(await kept()).toEqual({});
  a.keep('long', 750.9, 1484, true);
  expect([a.of('long'), a.of('short'), await kept()]).toEqual([750, 0, { long: 750 }]);
  const b = fresh();
  const told = jest.fn();
  b.subscribe(told);
  await b.load();
  expect([b.of('long'), told.mock.calls.length]).toEqual([750, 1]);
  b.keep('long', 1480, 1484);
  expect([b.of('long'), await kept()]).toEqual([0, {}]);
});
it('what was heard before the phone answered is newer, and what is not a place is left', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify({ long: 100, other: 200, odd: 'x', none: -3 }));
  const a = fresh();
  a.keep('long', 300, 1484);
  await a.load();
  expect(['long', 'other', 'odd', 'none'].map(a.of)).toEqual([300, 200, 0, 0]);
  await AsyncStorage.setItem(KEY, '{');
  const b = fresh();
  await b.load();
  expect(b.of('long')).toBe(0);
});
it('keeps the last hundred', async () => {
  const a = fresh();
  for (let i = 0; i < 130; i++) a.keep(`c${i}`, 200 + i, 1484, true);
  expect([Object.keys(await kept()).length, a.of('c0'), a.of('c29'), a.of('c30'), a.of('c129')]).toEqual([100, 0, 0, 230, 329]);
});
