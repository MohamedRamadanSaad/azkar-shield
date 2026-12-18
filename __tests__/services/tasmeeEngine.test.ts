import { NativeModules } from 'react-native';

// The engine's module would call NativeModules.Onnxruntime.install() as it loads (fatal in a release
// bundle when the native module is missing: 1.2.8 (164), 18 Dec). It must never be loaded then.
const mockLoaded = jest.fn();
jest.mock(
  '@tilawa/core/react-native',
  () => {
    mockLoaded();
    return { createTilawa: jest.fn() };
  },
  { virtual: true },
);

import { engineAvailable, loadEngine, TasmeeEngineMissing } from '../../src/services/tasmee';

describe('«التسميع» without the native ONNX Runtime', () => {
  const before = NativeModules.Onnxruntime;
  afterEach(() => {
    NativeModules.Onnxruntime = before;
  });

  it('says the engine is missing and never loads its module', async () => {
    NativeModules.Onnxruntime = undefined;
    expect(engineAvailable()).toBe(false);
    await expect(loadEngine(false)).rejects.toBeInstanceOf(TasmeeEngineMissing);
    expect(mockLoaded).not.toHaveBeenCalled();
  });

  it('finds it when the native module is linked', () => {
    NativeModules.Onnxruntime = { install: () => true };
    expect(engineAvailable()).toBe(true);
  });
});
