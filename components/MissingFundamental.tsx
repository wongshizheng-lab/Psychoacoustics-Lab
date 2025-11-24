import React, { useEffect, useRef, useState } from 'react';
import { Mic2, Waves, Play, Square, ToggleLeft, ToggleRight } from 'lucide-react';
import { audioService, createFormantFilter } from '../services/audio';

export const MissingFundamental: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasFundamental, setHasFundamental] = useState(true);
  const [soundType, setSoundType] = useState<'complex' | 'voice'>('complex');
  
  const oscsRef = useRef<AudioNode[]>([]);
  
  const FUNDAMENTAL = 150; // ~ Male voice pitch

  const stopAudio = () => {
    oscsRef.current.forEach(node => {
        try {
            (node as any).stop && (node as any).stop();
            node.disconnect();
        } catch(e) {}
    });
    oscsRef.current = [];
    setIsPlaying(false);
  };

  const playComplexTone = async () => {
      const ctx = await audioService.init();
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.value = 0.1;
      gain.connect(ctx.destination);

      // Create harmonic series: 1f, 2f, 3f, 4f, 5f...
      for (let i = 1; i <= 8; i++) {
          if (i === 1 && !hasFundamental) continue;

          const osc = ctx.createOscillator();
          osc.frequency.value = FUNDAMENTAL * i;
          osc.type = 'sine'; // Pure harmonics
          osc.connect(gain);
          osc.start(now);
          oscsRef.current.push(osc);
      }
      oscsRef.current.push(gain);
      setIsPlaying(true);
  };

  const playVowel = async () => {
      // Simulate "Ah" vowel (/a/) using subtractive synthesis
      // Source: Sawtooth (rich spectrum) -> Filters: F1 ~700Hz, F2 ~1200Hz
      const ctx = await audioService.init();
      const now = ctx.currentTime;
      
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.2;
      masterGain.connect(ctx.destination);

      // Source 1: The Fundamental (Optional)
      if (hasFundamental) {
          const fundOsc = ctx.createOscillator();
          fundOsc.type = 'sawtooth';
          fundOsc.frequency.value = FUNDAMENTAL;
          
          const fundGain = ctx.createGain();
          fundGain.gain.value = 0.5;
          
          fundOsc.connect(fundGain);
          fundGain.connect(masterGain);
          fundOsc.start(now);
          oscsRef.current.push(fundOsc, fundGain);
      }

      // Source 2: The Harmonics (The "Residue")
      // We simulate the rest of the vocal fold buzz
      const buzzOsc = ctx.createOscillator();
      buzzOsc.type = 'sawtooth';
      buzzOsc.frequency.value = FUNDAMENTAL; 
      
      // If fundamental is missing, we highpass the buzz to remove the 150Hz energy
      // effectively leaving 300, 450, 600...
      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.value = hasFundamental ? 0 : 250; 

      // Formant Filters for "Ah"
      const f1 = createFormantFilter(ctx, 730, 4); // F1
      const f2 = createFormantFilter(ctx, 1090, 4); // F2
      
      // Parallel routing for formants
      buzzOsc.connect(highPass);
      
      highPass.connect(f1);
      f1.connect(masterGain);

      highPass.connect(f2);
      f2.connect(masterGain);

      buzzOsc.start(now);
      
      oscsRef.current.push(buzzOsc, highPass, f1, f2, masterGain);
      setIsPlaying(true);
  };

  const togglePlayback = () => {
      if (isPlaying) stopAudio();
      else {
          if (soundType === 'complex') playComplexTone();
          else playVowel();
      }
  };

  // If settings change while playing, restart
  useEffect(() => {
      if (isPlaying) {
          stopAudio();
          if (soundType === 'complex') playComplexTone();
          else playVowel();
      }
  }, [hasFundamental, soundType]);

  useEffect(() => {
      return () => stopAudio();
  }, []);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
      <div className="space-y-6">
         
         {/* Type Selector */}
         <div className="flex bg-slate-800 p-1 rounded-lg">
            <button 
                onClick={() => setSoundType('complex')}
                className={`flex-1 py-2 rounded-md text-sm font-bold flex items-center justify-center gap-2 transition-all ${soundType === 'complex' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
                <Waves size={16}/> Harmonic Series
            </button>
            <button 
                onClick={() => setSoundType('voice')}
                className={`flex-1 py-2 rounded-md text-sm font-bold flex items-center justify-center gap-2 transition-all ${soundType === 'voice' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
                <Mic2 size={16}/> Vowel "Ah"
            </button>
         </div>

         {/* Control Card */}
         <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-sky-500 to-indigo-500"></div>
            
            <h3 className="text-lg font-bold text-white mb-6">
                {soundType === 'complex' ? 'Tone Generator' : 'Synthetic Voice'}
            </h3>

            <div className="flex items-center justify-between bg-slate-800 rounded-lg p-4 mb-6">
                <div className="text-left">
                    <div className="text-white font-bold">Fundamental ({FUNDAMENTAL}Hz)</div>
                    <div className="text-xs text-slate-400">The lowest frequency component</div>
                </div>
                <button 
                    onClick={() => setHasFundamental(!hasFundamental)}
                    className={`transition-colors ${hasFundamental ? 'text-green-400' : 'text-slate-600'}`}
                >
                    {hasFundamental ? <ToggleRight size={40} fill="currentColor" className="opacity-20"/> : <ToggleLeft size={40}/>}
                </button>
            </div>

            <button
                onClick={togglePlayback}
                className={`w-full py-4 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${
                isPlaying 
                    ? 'bg-red-500/10 text-red-400 border border-red-500/50' 
                    : 'bg-sky-500 text-white hover:bg-sky-600 shadow-lg shadow-sky-500/20'
                }`}
            >
                {isPlaying ? <><Square size={20} fill="currentColor" /> Stop Sound</> : <><Play size={20} fill="currentColor" /> Play Sound</>}
            </button>
         </div>
      </div>

      {/* Education Side */}
      <div className="space-y-5">
          <div className="p-5 rounded-xl border border-slate-700 bg-slate-800/30">
              <h4 className="text-white font-semibold mb-3 flex items-center gap-2">
                  <span className="bg-sky-500/20 text-sky-400 text-xs px-2 py-1 rounded">Experiment</span>
                  What do you hear?
              </h4>
              <p className="text-slate-300 text-sm leading-relaxed mb-4">
                  1. Start playback with the Fundamental <strong>ON</strong>.<br/>
                  2. Toggle the Fundamental <strong>OFF</strong> while listening.
              </p>
              <div className="bg-sky-900/20 p-3 rounded border border-sky-500/20">
                  <p className="text-sky-200 text-sm">
                      <strong>Observation:</strong> The pitch should remain stable at {FUNDAMENTAL}Hz, even though that frequency is physically removed. The timbre (color) changes, becoming "thinner", but the note name stays the same.
                  </p>
              </div>
          </div>
          
          <p className="text-slate-500 text-xs italic">
              * In the "Vowel" mode, we use Formant Synthesis. Filtering a buzzing source (sawtooth) at 730Hz and 1090Hz mimics the human vocal tract shaping an "Ah" sound. Removing the fundamental makes it sound like a telephone voice, but still male.
          </p>
      </div>
    </div>
  );
};