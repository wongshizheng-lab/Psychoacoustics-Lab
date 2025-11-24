export type OscillatorType = 'sine' | 'square' | 'sawtooth' | 'triangle';

export interface AudioContextState {
  ctx: AudioContext | null;
  isReady: boolean;
  init: () => Promise<void>;
}