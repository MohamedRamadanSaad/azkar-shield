/**
 * «التسميع»: the files the on-device recitation engine (Tilawa, @tilawa/core 2.5.1, MIT, code and
 * weights) needs, downloaded once from tilawa.dev on the reader's consent and kept on the phone.
 * Pinned to the package's own registry (__tests__/domain/tasmee.test.ts checks them against it).
 */
export const TASMEE_BASE = 'https://tilawa.dev/v3/';

export interface TasmeeFile {
  /** The engine's own storage key. */
  readonly key: string;
  readonly url: string;
  readonly bytes: number;
  readonly sha256: string;
}

/** The light listener (v3 lite): enough for most phones. */
export const TASMEE_MODEL: TasmeeFile = {
  key: 'tilawa-v3-lite-c16-l256-int8@1/model.onnx',
  url: `${TASMEE_BASE}models/tilawa-v3-lite-c16-l256-int8/1/model.onnx`,
  bytes: 24_869_045,
  sha256: '532f6195f75e4801ce4f99797de891debc5dc6bde27d9cfc4d9a8ab87409533a',
};

/** The words of the Quran as the engine hears them (Tanzil's text, phonemized), matched to the Complex's words by position. */
export const TASMEE_REFERENCE: TasmeeFile = {
  key: 'reference/ref-v3.json',
  url: `${TASMEE_BASE}reference/ref-v3.json`,
  bytes: 8_517_268,
  sha256: '9e9cdfa8e6cf394306b0980d9a0db33040aa187fbb1ad2c797271eaf555ed077',
};

/** The word checker for the experimental pronunciation notes: downloaded only when they are turned on. */
export const TASMEE_VERIFIER: TasmeeFile = {
  key: 'tilawa-v5-word-microscope-int8@1/model.onnx',
  url: `${TASMEE_BASE}models/tilawa-v5-word-microscope-int8/1/model.onnx`,
  bytes: 2_293_351,
  sha256: '419d9d508b8898e015043e64611961d63cbcee956f963f965b62f63827058013',
};

/** What the first download takes: the listener and the reference. */
export const TASMEE_FIRST_BYTES = TASMEE_MODEL.bytes + TASMEE_REFERENCE.bytes;
