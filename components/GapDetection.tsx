import React, { useState } from 'react';
import { Play, Clock } from 'lucide-react';
import { audioService, createWhiteNoiseBuffer } from '../services/audio';

export const GapDetection: React.FC = () => {
  const [gapMs, setGapMs] = useState(20);
  const [isPlaying, setIsPlaying] = useState(false);

  const playStimulus = async () => {
      if (isPlaying) return;
      setIsPlaying(true);

      const ctx = await audioService.init();
      
      const duration = 1.0; // 1 second noise
      const buffer = createWhiteNoiseBuffer(ctx, duration);
      const data = buffer.getChannelData(0);

      // Insert gap in middle
      if (gapMs > 0) {
        const gapSamples = Math.floor((gapMs / 1000) * ctx.sampleRate);
        const start = Math.floor((duration / 2) * ctx.sampleRate);
        
        // Apply a tiny fade to avoid clicking at gap boundaries? 
        // For strict gap detection, abrupt is often used, but can cause spectral splatter.
        // We will do hard silence for this demo as it's standard for simple gap tests.
        for (let i = start; i < start + gapSamples; i++) {
            if (i < data.length) data[i] = 0;
        }
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      
      const gain = ctx.createGain();
      // Fade in/out outer edges slightly to avoid start/stop clicks
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
      gain.gain.setValueAtTime(0.3, ctx.currentTime + duration - 0.05);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + duration);

      source.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      source.onended = () => setIsPlaying(false);
  };

  return (
    <div className="flex flex-col items-center space-y-8">
        <div className="text-center max-w-lg">
            <p className="text-slate-400 mb-4">
                White noise will play for 1 second. A silence gap is inserted in the middle. Can you hear the interruption?
            </p>
        </div>

        <div className="bg-slate-900 p-8 rounded-2xl border border-slate-800 w-full max-w-md flex flex-col items-center gap-6 relative overflow-hidden">
            
            {/* Visualizer Representation */}
            <div className="w-full h-16 bg-slate-800 rounded flex items-center overflow-hidden relative opacity-50">
                <div className="h-full bg-slate-600 flex-1"></div>
                <div className="h-full bg-slate-900 transition-all duration-300 border-x border-slate-500" style={{ width: `${Math.min(gapMs * 2, 100)}%` }}></div>
                <div className="h-full bg-slate-600 flex-1"></div>
            </div>

            {/* Control */}
            <div className="w-full">
                 <div className="flex justify-between text-white font-bold mb-2">
                    <span className="flex items-center gap-2"><Clock size={16} className="text-sky-400"/> Gap Duration</span>
                    <span className="text-sky-400 text-xl">{gapMs} ms</span>
                 </div>
                 <input 
                    type="range" 
                    min="0" max="100" step="2" 
                    value={gapMs} 
                    onChange={(e) => setGapMs(Number(e.target.value))}
                    className="w-full h-3 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-500"
                 />
                 <div className="flex justify-between text-xs text-slate-500 mt-1">
                     <span>0ms (Continuous)</span>
                     <span>100ms (Obvious)</span>
                 </div>
            </div>

            <button
                onClick={playStimulus}
                disabled={isPlaying}
                className={`w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-xl ${
                    isPlaying ? 'bg-green-500 scale-105' : 'bg-white hover:bg-slate-200'
                }`}
            >
                <Play size={32} className={isPlaying ? 'text-white' : 'text-slate-900 ml-1'} fill="currentColor" />
            </button>
        </div>
        
        <div className="text-xs text-slate-500 bg-slate-800/50 p-4 rounded-lg">
            <strong>Scientific Context:</strong> The "Gap Detection Threshold" is usually around 2-3ms for healthy ears using broadband noise. If the gap is too short, the auditory system integrates energy over the gap, making it inaudible.
        </div>
    </div>
  );
};