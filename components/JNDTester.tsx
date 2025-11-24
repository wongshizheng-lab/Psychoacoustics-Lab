import React, { useState } from 'react';
import { Play, RotateCcw, Settings, Volume2, Activity } from 'lucide-react';
import { audioService, dBToGain } from '../services/audio';

export const JNDTester: React.FC = () => {
  const [mode, setMode] = useState<'pitch' | 'loudness'>('pitch');
  
  // Pitch State
  const [baseFreq, setBaseFreq] = useState(1000);
  const [deltaFreq, setDeltaFreq] = useState(5); // Hz difference
  
  // Loudness State
  const [baseDb, setBaseDb] = useState(60);
  const [deltaDb, setDeltaDb] = useState(2); // dB difference

  const [isPlaying, setIsPlaying] = useState(false);
  const [playingWhich, setPlayingWhich] = useState<'A' | 'B' | null>(null);

  const playTone = async (freq: number, db: number, id: 'A' | 'B') => {
      const ctx = await audioService.init();
      setPlayingWhich(id);
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.value = freq;
      
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(dBToGain(db), now + 0.05);
      gain.gain.setValueAtTime(dBToGain(db), now + 0.4);
      gain.gain.linearRampToValueAtTime(0, now + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.5);

      setTimeout(() => setPlayingWhich(null), 500);
  };

  const playSequence = async () => {
      if (isPlaying) return;
      setIsPlaying(true);
      
      // Tone A (Reference)
      await playTone(baseFreq, baseDb, 'A');
      
      // Wait 500ms
      await new Promise(r => setTimeout(r, 600));
      
      // Tone B (Comparison)
      const freqB = mode === 'pitch' ? baseFreq + deltaFreq : baseFreq;
      const dbB = mode === 'loudness' ? baseDb + deltaDb : baseDb;
      
      await playTone(freqB, dbB, 'B');
      setIsPlaying(false);
  };

  return (
    <div className="space-y-6">
        {/* Mode Toggle */}
        <div className="flex bg-slate-800 p-1 rounded-lg max-w-md mx-auto">
            <button 
                onClick={() => setMode('pitch')}
                className={`flex-1 py-2 rounded-md text-sm font-bold flex items-center justify-center gap-2 transition-all ${mode === 'pitch' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
                <Activity size={16}/> Pitch JND
            </button>
            <button 
                onClick={() => setMode('loudness')}
                className={`flex-1 py-2 rounded-md text-sm font-bold flex items-center justify-center gap-2 transition-all ${mode === 'loudness' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
                <Volume2 size={16}/> Loudness JND
            </button>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 flex flex-col items-center gap-8">
            
            {/* Visualization of A/B */}
            <div className="flex gap-12 items-center justify-center h-32">
                <div className={`w-24 h-24 rounded-full border-4 flex items-center justify-center text-2xl font-bold transition-all ${playingWhich === 'A' ? 'border-sky-500 bg-sky-500/20 text-white scale-110 shadow-[0_0_20px_rgba(14,165,233,0.5)]' : 'border-slate-700 text-slate-600'}`}>
                    A
                </div>
                <div className="text-slate-600 font-mono">vs</div>
                <div className={`w-24 h-24 rounded-full border-4 flex items-center justify-center text-2xl font-bold transition-all ${playingWhich === 'B' ? 'border-indigo-500 bg-indigo-500/20 text-white scale-110 shadow-[0_0_20px_rgba(99,102,241,0.5)]' : 'border-slate-700 text-slate-600'}`}>
                    B
                </div>
            </div>

            {/* Controls */}
            <div className="w-full max-w-lg space-y-6">
                {mode === 'pitch' ? (
                    <>
                        <div className="space-y-2">
                            <div className="flex justify-between text-sm text-slate-400">
                                <span>Base Frequency</span>
                                <span>{baseFreq} Hz</span>
                            </div>
                            <input type="range" min="200" max="2000" step="50" value={baseFreq} onChange={e => setBaseFreq(Number(e.target.value))} className="w-full h-2 bg-slate-700 rounded-lg accent-sky-500"/>
                        </div>
                        <div className="space-y-2 bg-indigo-900/20 p-4 rounded-xl border border-indigo-500/30">
                            <div className="flex justify-between text-sm text-white font-bold">
                                <span>Difference (Δf)</span>
                                <span className="text-indigo-400">{deltaFreq} Hz</span>
                            </div>
                            <input type="range" min="0" max="50" step="1" value={deltaFreq} onChange={e => setDeltaFreq(Number(e.target.value))} className="w-full h-2 bg-slate-700 rounded-lg accent-indigo-500"/>
                            <div className="flex justify-between text-xs text-slate-500 px-1">
                                <span>Same</span>
                                <span>Very Different</span>
                            </div>
                        </div>
                    </>
                ) : (
                    <>
                         <div className="space-y-2">
                            <div className="flex justify-between text-sm text-slate-400">
                                <span>Base Loudness</span>
                                <span>{baseDb} dB</span>
                            </div>
                            <input type="range" min="40" max="80" step="5" value={baseDb} onChange={e => setBaseDb(Number(e.target.value))} className="w-full h-2 bg-slate-700 rounded-lg accent-sky-500"/>
                        </div>
                        <div className="space-y-2 bg-indigo-900/20 p-4 rounded-xl border border-indigo-500/30">
                            <div className="flex justify-between text-sm text-white font-bold">
                                <span>Difference (ΔI)</span>
                                <span className="text-indigo-400">{deltaDb} dB</span>
                            </div>
                            <input type="range" min="0" max="10" step="0.5" value={deltaDb} onChange={e => setDeltaDb(Number(e.target.value))} className="w-full h-2 bg-slate-700 rounded-lg accent-indigo-500"/>
                        </div>
                    </>
                )}

                <button 
                    onClick={playSequence}
                    disabled={isPlaying}
                    className="w-full py-4 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold shadow-lg shadow-sky-500/20 disabled:opacity-50 transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                   <Play fill="currentColor" size={20}/> Play Comparison (A then B)
                </button>
            </div>
        </div>
        
        <p className="text-center text-xs text-slate-500 max-w-md mx-auto">
            Try to find the threshold where you can <em>just barely</em> tell B is different from A. This is your JND for this frequency/intensity.
        </p>
    </div>
  );
};