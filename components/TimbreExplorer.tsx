import React, { useEffect, useRef, useState } from 'react';
import { Activity, Play, Square, Sliders, Music } from 'lucide-react';
import { audioService } from '../services/audio';

// Harmonics + Envelope Configuration
interface InstrumentPreset {
    name: string;
    harmonics: number[]; // 1st, 2nd, 3rd, 4th, 5th...
    attack: number;
    decay: number;
    release: number;
}

const PRESETS: Record<string, InstrumentPreset> = {
    pure: { name: "Pure Tone", harmonics: [1, 0, 0, 0, 0, 0], attack: 0.05, decay: 0.1, release: 0.1 },
    violin: { name: "Violin", harmonics: [1, 0.8, 0.6, 0.5, 0.4, 0.3], attack: 0.4, decay: 0.1, release: 0.5 },
    piano: { name: "Piano (Approx)", harmonics: [1, 0.6, 0.3, 0.1, 0.05, 0.02], attack: 0.01, decay: 0.8, release: 0.5 },
    guzheng: { name: "Gu Zheng (Zither)", harmonics: [1, 0.9, 0.1, 0.3, 0.6, 0.1], attack: 0.005, decay: 1.2, release: 1.0 },
};

export const TimbreExplorer: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [harmonics, setHarmonics] = useState<number[]>([1, 0, 0, 0, 0, 0]); 
  const [envelope, setEnvelope] = useState({ attack: 0.05, decay: 0.5, release: 0.5 });
  const [fundamental, setFundamental] = useState(220);
  
  const oscsRef = useRef<{osc: OscillatorNode, gain: GainNode}[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);

  const loadPreset = (key: string) => {
      const p = PRESETS[key];
      setHarmonics([...p.harmonics]);
      setEnvelope({ attack: p.attack, decay: p.decay, release: p.release });
      // If playing, restart note to hear envelope
      if (isPlaying) {
          stopAudio();
          setTimeout(() => startAudio(p.harmonics, { attack: p.attack, decay: p.decay, release: p.release }), 100);
      }
  };

  const startAudio = async (currentHarmonics = harmonics, currentEnv = envelope) => {
      const ctx = await audioService.init();
      const analyser = audioService.getAnalyser();
      const now = ctx.currentTime;
      
      const newOscs = currentHarmonics.map((amp, i) => {
          if (amp < 0.01) return null; // Skip silent harmonics to save CPU

          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          
          // Slight detuning for realism on higher harmonics
          const detune = i > 0 ? (Math.random() * 2 - 1) : 0; 
          
          osc.frequency.value = fundamental * (i + 1) + detune;
          osc.type = 'sine';
          
          // Scale amplitude
          const finalAmp = amp * 0.3; // Master scaling
          
          // Apply scaled envelope manually
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(0, now);
          
          // Attack
          gain.gain.linearRampToValueAtTime(finalAmp, now + currentEnv.attack);
          
          // Decay (Simulate pluck decaying to silence if no sustain logic, or low level)
          // We use exponential ramp but ensure target is not 0
          const decayTarget = Math.max(0.0001, finalAmp * 0.01);
          gain.gain.exponentialRampToValueAtTime(decayTarget, now + currentEnv.attack + currentEnv.decay);
          
          // Fade to complete silence at end
          gain.gain.linearRampToValueAtTime(0, now + currentEnv.attack + currentEnv.decay + 0.05);

          osc.connect(gain);
          gain.connect(analyser);
          gain.connect(ctx.destination);
          
          osc.start(now);
          return { osc, gain };
      }).filter(Boolean) as {osc: OscillatorNode, gain: GainNode}[];

      oscsRef.current = newOscs;
      setIsPlaying(true);
      drawOscilloscope();

      // Auto-stop after decay for plucked/percussive sounds
      const duration = currentEnv.attack + currentEnv.decay + 0.5;
      setTimeout(() => {
         if (isPlaying) { // Only if we haven't manually stopped/restarted
             // Optional: visual cleanup, but we keep 'isPlaying' true until user toggles or we add auto-off logic
         }
      }, duration * 1000);
  };

  const stopAudio = () => {
      const ctx = audioService.getContext();
      const now = ctx.currentTime;
      
      oscsRef.current.forEach(({osc, gain}) => {
          // Quick fade out to avoid clicks
          gain.gain.cancelScheduledValues(now);
          gain.gain.linearRampToValueAtTime(0, now + 0.05);
          osc.stop(now + 0.05);
          setTimeout(() => {
            osc.disconnect();
            gain.disconnect();
          }, 100);
      });
      oscsRef.current = [];
      setIsPlaying(false);
      cancelAnimationFrame(animationRef.current);
  };

  // Oscilloscope
  const drawOscilloscope = () => {
      if (!canvasRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const analyser = audioService.getAnalyser();
      if (!ctx || !analyser) return;

      const bufferLength = analyser.fftSize;
      const dataArray = new Uint8Array(bufferLength);

      const draw = () => {
          animationRef.current = requestAnimationFrame(draw);
          analyser.getByteTimeDomainData(dataArray);

          ctx.fillStyle = 'rgb(15, 23, 42)';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#38bdf8';
          ctx.beginPath();

          const sliceWidth = canvas.width * 1.0 / bufferLength;
          let x = 0;

          for (let i = 0; i < bufferLength; i++) {
              const v = dataArray[i] / 128.0;
              const y = v * canvas.height / 2;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
              x += sliceWidth;
          }
          ctx.lineTo(canvas.width, canvas.height / 2);
          ctx.stroke();
      };
      draw();
  };

  const updateHarmonic = (index: number, val: number) => {
      const newH = [...harmonics];
      newH[index] = val;
      setHarmonics(newH);
  };

  return (
    <div className="space-y-8">
      {/* Visualizer */}
      <div className="relative w-full h-40 bg-slate-900 rounded-xl border border-slate-700 overflow-hidden shadow-inner">
        <canvas ref={canvasRef} width={800} height={200} className="w-full h-full" />
        <div className="absolute top-2 left-3 text-xs text-slate-500 font-mono flex items-center gap-1">
            <Activity size={12}/> Real-time Oscilloscope
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Controls Column 1: Harmonics */}
        <div className="space-y-4 bg-slate-800/50 p-5 rounded-xl border border-slate-700">
            <div className="flex items-center justify-between mb-2">
                <h4 className="text-white text-sm font-bold uppercase tracking-wider flex items-center gap-2"><Sliders size={14}/> Harmonics</h4>
            </div>
            <div className="space-y-3">
                {harmonics.map((val, i) => (
                    <div key={i} className="flex items-center gap-3">
                        <span className="text-xs text-slate-400 w-8 font-mono">{i+1}f</span>
                        <input 
                            type="range" min="0" max="1" step="0.01" 
                            value={val}
                            onChange={(e) => updateHarmonic(i, parseFloat(e.target.value))}
                            className="flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-500"
                        />
                    </div>
                ))}
            </div>
        </div>

        {/* Controls Column 2: Envelope & Pitch */}
        <div className="space-y-4 bg-slate-800/50 p-5 rounded-xl border border-slate-700">
             <h4 className="text-white text-sm font-bold uppercase tracking-wider flex items-center gap-2"><Activity size={14}/> Envelope (ADSR)</h4>
             
             <div className="space-y-4 pt-2">
                <div>
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                        <span>Attack (Sharpness)</span>
                        <span>{envelope.attack}s</span>
                    </div>
                    <input 
                        type="range" min="0.001" max="1.0" step="0.001" 
                        value={envelope.attack}
                        onChange={(e) => setEnvelope({...envelope, attack: parseFloat(e.target.value)})}
                        className="w-full h-1.5 bg-slate-700 rounded-lg accent-indigo-500"
                    />
                </div>
                <div>
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                        <span>Decay (Length)</span>
                        <span>{envelope.decay}s</span>
                    </div>
                    <input 
                        type="range" min="0.1" max="3.0" step="0.1" 
                        value={envelope.decay}
                        onChange={(e) => setEnvelope({...envelope, decay: parseFloat(e.target.value)})}
                        className="w-full h-1.5 bg-slate-700 rounded-lg accent-indigo-500"
                    />
                </div>
                <hr className="border-slate-700"/>
                <div>
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                        <span>Base Pitch</span>
                        <span>{fundamental} Hz</span>
                    </div>
                    <input 
                        type="range" min="100" max="880" step="10" 
                        value={fundamental}
                        onChange={(e) => setFundamental(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-slate-700 rounded-lg accent-slate-500"
                    />
                </div>
             </div>
        </div>

        {/* Controls Column 3: Presets & Action */}
        <div className="flex flex-col gap-4">
            <h4 className="text-slate-400 text-xs font-bold uppercase tracking-wider">Instrument Presets</h4>
            <div className="grid grid-cols-1 gap-2">
                {Object.keys(PRESETS).map(key => (
                    <button 
                        key={key}
                        onClick={() => loadPreset(key)}
                        className="px-4 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium text-left border border-slate-700 transition-colors flex items-center gap-2"
                    >
                        <Music size={14} className="opacity-50"/> {PRESETS[key].name}
                    </button>
                ))}
            </div>
            
            <button
                onClick={() => isPlaying ? stopAudio() : startAudio()}
                className={`mt-auto w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 ${
                isPlaying 
                    ? 'bg-red-500 text-white hover:bg-red-600' 
                    : 'bg-sky-500 text-white hover:bg-sky-600'
                }`}
            >
                {isPlaying ? <><Square size={20} fill="currentColor" /> Stop Note</> : <><Play size={20} fill="currentColor" /> Play Note</>}
            </button>
        </div>

      </div>
    </div>
  );
};