import React, { useEffect, useRef, useState } from 'react';
import { Phone, Mic2, Waves, Play, Square, AlertCircle, Check } from 'lucide-react';
import { audioService, createFormantFilter } from '../services/audio';

// Frequencies for demonstration
const PITCH_EXAMPLES = [
    { freq: 110, label: "Low A (110Hz)", note: "Fundamental is well below phone cutoff." },
    { freq: 150, label: "Male Voice (150Hz)", note: "Typical adult male fundamental." },
    { freq: 220, label: "Mid A (220Hz)", note: "Fundamental is still cut." },
    { freq: 300, label: "High D (300Hz)", note: "At the edge of the phone cutoff." },
    { freq: 440, label: "A4 (440Hz)", note: "Fundamental passes through." },
];

export const MissingFundamental: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTelephoneMode, setIsTelephoneMode] = useState(false);
  const [timbre, setTimbre] = useState<'complex' | 'voice'>('complex');
  const [fundamental, setFundamental] = useState(150);
  
  const oscsRef = useRef<AudioNode[]>([]);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);

  // Phone Bandwidth Standard: ~300Hz to ~3400Hz
  const PHONE_LOW_CUT = 300;
  const PHONE_HIGH_CUT = 3400;

  const stopAudio = () => {
    oscsRef.current.forEach(node => {
        try {
            (node as any).stop && (node as any).stop();
            node.disconnect();
        } catch(e) {}
    });
    oscsRef.current = [];
    setIsPlaying(false);
    cancelAnimationFrame(animationRef.current);
  };

  const startAudio = async () => {
      const ctx = await audioService.init();
      const analyser = audioService.getAnalyser();
      analyzerRef.current = analyser;
      
      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.3;
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      // 1. Source Generation
      let sourceNode: AudioNode;

      if (timbre === 'complex') {
          // Sawtooth is rich in even and odd harmonics (1/n amplitude)
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.value = fundamental;
          osc.start(now);
          sourceNode = osc;
          oscsRef.current.push(osc);
      } else {
          // Synthetic Voice ("Ah" vowel)
          // Source: Sawtooth (Glottal buzz) -> Formants (Vocal Tract)
          const buzz = ctx.createOscillator();
          buzz.type = 'sawtooth';
          buzz.frequency.value = fundamental;
          buzz.start(now);
          oscsRef.current.push(buzz);

          // Formant Filters (Approximate "Ah")
          const f1 = createFormantFilter(ctx, 700, 3.5);  // F1
          const f2 = createFormantFilter(ctx, 1200, 3.5); // F2
          const f3 = createFormantFilter(ctx, 2600, 3.5); // F3 (Added for presence)

          // Parallel routing
          const f1Gain = ctx.createGain(); f1Gain.gain.value = 1.0;
          const f2Gain = ctx.createGain(); f2Gain.gain.value = 0.5;
          const f3Gain = ctx.createGain(); f3Gain.gain.value = 0.2;

          buzz.connect(f1).connect(f1Gain);
          buzz.connect(f2).connect(f2Gain);
          buzz.connect(f3).connect(f3Gain);

          const voiceMerge = ctx.createGain();
          f1Gain.connect(voiceMerge);
          f2Gain.connect(voiceMerge);
          f3Gain.connect(voiceMerge);
          
          sourceNode = voiceMerge;
          oscsRef.current.push(f1, f2, f3, f1Gain, f2Gain, f3Gain, voiceMerge);
      }

      // 2. Telephone Filtering Stage
      if (isTelephoneMode) {
          // Steep Highpass at 300Hz
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = PHONE_LOW_CUT;
          hp.Q.value = 2; // slight resonance at cutoff to emphasize the "tinny" sound

          // Lowpass at 3400Hz
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = PHONE_HIGH_CUT;
          
          sourceNode.connect(hp);
          hp.connect(lp);
          lp.connect(masterGain);
          
          oscsRef.current.push(hp, lp);
      } else {
          sourceNode.connect(masterGain);
      }

      oscsRef.current.push(masterGain);
      setIsPlaying(true);
      drawSpectrum();
  };

  const togglePlayback = () => {
      if (isPlaying) stopAudio();
      else startAudio();
  };

  // Restart if parameters change while playing
  useEffect(() => {
      if (isPlaying) {
          stopAudio();
          startAudio();
      }
  }, [fundamental, isTelephoneMode, timbre]);

  useEffect(() => {
      return () => stopAudio();
  }, []);

  // Visualizer
  const drawSpectrum = () => {
      if (!canvasRef.current || !analyzerRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const analyser = analyzerRef.current;
      if (!ctx || !analyser) return;

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const draw = () => {
          animationRef.current = requestAnimationFrame(draw);
          analyser.getByteFrequencyData(dataArray);

          ctx.fillStyle = '#0f172a'; // Slate 900
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          const barWidth = (canvas.width / bufferLength) * 2.5;
          let barHeight;
          let x = 0;

          for (let i = 0; i < bufferLength; i++) {
              barHeight = dataArray[i] / 2;
              
              // Color based on telephone window
              const freq = i * audioService.getContext().sampleRate / (2 * bufferLength);
              let fillStyle = '#38bdf8'; // Default Sky
              
              if (isTelephoneMode) {
                  if (freq < PHONE_LOW_CUT) fillStyle = '#ef4444'; // Red (Cut)
                  else if (freq > PHONE_HIGH_CUT) fillStyle = '#64748b'; // Slate (High cut)
                  else fillStyle = '#22c55e'; // Green (Pass)
              }

              ctx.fillStyle = fillStyle;
              ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
              x += barWidth + 1;
              if (x > canvas.width) break;
          }
          
          // Draw cutoff lines
          if (isTelephoneMode) {
             const xLow = (PHONE_LOW_CUT / (audioService.getContext().sampleRate / 2)) * canvas.width;
             ctx.strokeStyle = '#ef4444';
             ctx.beginPath(); ctx.moveTo(xLow, 0); ctx.lineTo(xLow, canvas.height); ctx.stroke();
             ctx.fillStyle = '#ef4444'; ctx.fillText('300Hz Cutoff', xLow + 5, 20);
          }
      };
      draw();
  };

  // Helper to calculate harmonic series state
  const getHarmonicStatus = (harmonicNum: number) => {
      const f = fundamental * harmonicNum;
      if (!isTelephoneMode) return 'neutral';
      if (f < PHONE_LOW_CUT) return 'cut';
      return 'pass';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      
      {/* LEFT: Controls */}
      <div className="space-y-6">
         
         {/* 1. Timbre Selection */}
         <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
             <label className="text-xs text-slate-400 font-bold uppercase mb-3 block">1. Choose Sound Source</label>
             <div className="flex gap-2">
                <button 
                    onClick={() => setTimbre('complex')}
                    className={`flex-1 py-3 px-4 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${timbre === 'complex' ? 'bg-sky-600 text-white ring-2 ring-sky-400' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                >
                    <Waves size={18}/> Complex Tone
                </button>
                <button 
                    onClick={() => setTimbre('voice')}
                    className={`flex-1 py-3 px-4 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all ${timbre === 'voice' ? 'bg-sky-600 text-white ring-2 ring-sky-400' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                >
                    <Mic2 size={18}/> Voice "Ah"
                </button>
             </div>
             <p className="text-xs text-slate-500 mt-2">
                 {timbre === 'complex' ? 'A sawtooth wave rich in all harmonics. Sounds like a buzzer.' : 'Formant synthesis simulating human vocal tract resonances.'}
             </p>
         </div>

         {/* 2. Pitch Selection */}
         <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
             <label className="text-xs text-slate-400 font-bold uppercase mb-3 block">2. Fundamental Frequency</label>
             <div className="grid grid-cols-2 gap-2">
                 {PITCH_EXAMPLES.map((ex) => (
                     <button
                        key={ex.freq}
                        onClick={() => setFundamental(ex.freq)}
                        className={`text-left p-3 rounded-lg border transition-all ${fundamental === ex.freq ? 'border-sky-500 bg-sky-900/30 text-white' : 'border-slate-700 hover:border-slate-600 text-slate-400'}`}
                     >
                         <div className="font-bold text-sm">{ex.label}</div>
                         <div className="text-[10px] opacity-70 leading-tight">{ex.note}</div>
                     </button>
                 ))}
             </div>
         </div>

         {/* 3. Telephone Filter */}
         <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
             <label className="text-xs text-slate-400 font-bold uppercase mb-3 block">3. Transmission Channel</label>
             <div className="flex items-center gap-4">
                 <button
                    onClick={() => setIsTelephoneMode(!isTelephoneMode)}
                    className={`flex-1 py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${isTelephoneMode ? 'bg-amber-600 text-white shadow-lg' : 'bg-slate-700 text-slate-400'}`}
                 >
                     <Phone size={20} className={isTelephoneMode ? "animate-pulse" : ""}/>
                     {isTelephoneMode ? "Telephone Mode (Band-Limited)" : "Full Fidelity Audio"}
                 </button>
             </div>
         </div>
      </div>

      {/* RIGHT: Visualization & Playback */}
      <div className="flex flex-col gap-6">
          
          {/* Main Play Button */}
          <button
                onClick={togglePlayback}
                className={`w-full py-6 rounded-xl font-bold text-lg flex items-center justify-center gap-3 shadow-xl transition-all active:scale-95 ${
                isPlaying 
                    ? 'bg-red-500 text-white hover:bg-red-600' 
                    : 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white hover:opacity-90'
                }`}
            >
                {isPlaying ? <><Square size={24} fill="currentColor" /> Stop Simulation</> : <><Play size={24} fill="currentColor" /> Play Sound</>}
          </button>

          {/* Harmonic Series Breakdown */}
          <div className="bg-slate-900 rounded-xl border border-slate-800 p-5 shadow-inner">
              <h4 className="text-white text-sm font-bold mb-4 flex items-center gap-2">
                  <Waves size={16} className="text-sky-400"/> Harmonic Series for {fundamental}Hz
              </h4>
              
              <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map(i => {
                      const f = fundamental * i;
                      const status = getHarmonicStatus(i);
                      return (
                        <div key={i} className={`flex items-center justify-between p-2 rounded border ${
                            status === 'cut' ? 'bg-red-900/10 border-red-900/30 opacity-50' : 
                            status === 'pass' && isTelephoneMode ? 'bg-green-900/10 border-green-900/30' : 
                            'bg-slate-800 border-slate-700'
                        }`}>
                            <div className="flex items-center gap-3">
                                <span className={`text-xs font-mono w-6 h-6 flex items-center justify-center rounded-full ${i === 1 ? 'bg-sky-500 text-white' : 'bg-slate-700 text-slate-400'}`}>
                                    {i}
                                </span>
                                <span className={status === 'cut' ? 'text-red-400 line-through' : 'text-slate-300'}>
                                    {f} Hz
                                </span>
                                {i === 1 && <span className="text-[10px] uppercase bg-slate-700 text-white px-1 rounded">Fundamental</span>}
                            </div>
                            
                            {isTelephoneMode && (
                                <div className="text-xs font-bold">
                                    {status === 'cut' ? 
                                        <span className="text-red-500 flex items-center gap-1"><AlertCircle size={12}/> REMOVED</span> : 
                                        <span className="text-green-500 flex items-center gap-1"><Check size={12}/> PASS</span>
                                    }
                                </div>
                            )}
                        </div>
                      )
                  })}
                  <div className="text-center text-slate-500 text-xs mt-2">... and higher harmonics</div>
              </div>

              {/* Real-time Canvas */}
              <div className="mt-4 h-24 bg-black rounded border border-slate-800 overflow-hidden relative">
                  <canvas ref={canvasRef} width={400} height={100} className="w-full h-full opacity-80" />
                  <div className="absolute bottom-1 right-2 text-[10px] text-slate-500">Frequency Spectrum</div>
              </div>
          </div>

          <div className="bg-sky-900/20 p-4 rounded-lg border border-sky-500/20 text-sm text-sky-200">
              <strong>Observation:</strong> Even when Telephone Mode removes the Fundamental (and maybe the 2nd harmonic), does the pitch (note name) change? <br/><br/>
              Most people still hear <strong>{fundamental} Hz</strong> (the pitch of the missing fundamental) because the brain calculates the "Greatest Common Divisor" of the remaining harmonics ({fundamental*3}, {fundamental*4}, {fundamental*5}...).
          </div>
      </div>
    </div>
  );
};
