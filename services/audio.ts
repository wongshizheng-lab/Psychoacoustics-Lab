// Singleton pattern for AudioContext to adhere to browser policies
class AudioService {
  private static instance: AudioService;
  public ctx: AudioContext | null = null;
  public analyser: AnalyserNode | null = null;
  public masterGain: GainNode | null = null;

  private constructor() {}

  public static getInstance(): AudioService {
    if (!AudioService.instance) {
      AudioService.instance = new AudioService();
    }
    return AudioService.instance;
  }

  public async init(): Promise<AudioContext> {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.8;
      
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.gain.value = 0.5; // Safety volume
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  public getContext(): AudioContext {
    if (!this.ctx) {
      throw new Error("AudioContext not initialized. Call init() first.");
    }
    return this.ctx;
  }

  public getAnalyser(): AnalyserNode {
      if (!this.analyser) {
          throw new Error("Analyser not initialized");
      }
      return this.analyser;
  }
}

export const audioService = AudioService.getInstance();

export const dBToGain = (db: number): number => {
  return Math.pow(10, db / 20);
};

export const gainToDB = (gain: number): number => {
    if (gain === 0) return -100;
    return 20 * Math.log10(gain);
}

// Create a short white noise buffer
export const createWhiteNoiseBuffer = (ctx: AudioContext, duration: number): AudioBuffer => {
  const bufferSize = ctx.sampleRate * duration;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
};

// Helper for Logarithmic Scale (Frequency)
export const freqToX = (freq: number, minFreq: number, maxFreq: number, width: number): number => {
    const minLog = Math.log10(minFreq);
    const maxLog = Math.log10(maxFreq);
    const freqLog = Math.log10(freq);
    return ((freqLog - minLog) / (maxLog - minLog)) * width;
};

// --- New Synthesis Helpers ---

// Apply an ADSR Envelope to a gain node
export const applyEnvelope = (
    ctx: AudioContext, 
    gainNode: GainNode, 
    startTime: number, 
    duration: number,
    attack: number = 0.01, 
    decay: number = 0.1, 
    sustainLevel: number = 0.7, 
    release: number = 0.5
) => {
    const t = startTime;
    gainNode.gain.cancelScheduledValues(t);
    gainNode.gain.setValueAtTime(0, t);
    
    // Attack
    gainNode.gain.linearRampToValueAtTime(1, t + attack);
    
    // Decay to Sustain
    // exponentialRampToValueAtTime requires strictly positive value
    const safeSustain = Math.max(0.0001, sustainLevel);
    gainNode.gain.exponentialRampToValueAtTime(safeSustain, t + attack + decay);
    
    // Release
    const stopTime = t + duration;
    gainNode.gain.setValueAtTime(safeSustain, stopTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, stopTime + release);

    // Fade to absolute silence using linear ramp at the end to clean up
    gainNode.gain.linearRampToValueAtTime(0, stopTime + release + 0.01);
};

// Formant Synthesis for Vowels
export const createFormantFilter = (ctx: AudioContext, freq: number, Q: number = 5): BiquadFilterNode => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = Q;
    return filter;
};