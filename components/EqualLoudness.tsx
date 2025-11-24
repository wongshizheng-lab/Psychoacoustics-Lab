import React, { useState } from 'react';
import { Play, CheckCircle, RefreshCw, Eye, Volume2 } from 'lucide-react';
import { audioService, dBToGain, freqToX } from '../services/audio';

// Data for 40, 60, 80 Phons (Approximate ISO 226:2003)
const CURVES: Record<number, {f: number, db: number}[]> = {
    40: [
        { f: 63, db: 58 }, { f: 125, db: 45 }, { f: 250, db: 42 }, { f: 500, db: 38 }, 
        { f: 1000, db: 40 }, { f: 2000, db: 37 }, { f: 4000, db: 35 }, { f: 8000, db: 45 }
    ],
    60: [
        { f: 63, db: 72 }, { f: 125, db: 63 }, { f: 250, db: 60 }, { f: 500, db: 58 }, 
        { f: 1000, db: 60 }, { f: 2000, db: 58 }, { f: 4000, db: 55 }, { f: 8000, db: 65 }
    ],
    80: [
        { f: 63, db: 90 }, { f: 125, db: 85 }, { f: 250, db: 82 }, { f: 500, db: 80 }, 
        { f: 1000, db: 80 }, { f: 2000, db: 78 }, { f: 4000, db: 75 }, { f: 8000, db: 85 }
    ]
};

const TEST_FREQUENCIES = [63, 125, 250, 500, 2000, 4000, 8000];
const REF_FREQ = 1000;

export const EqualLoudness: React.FC = () => {
  const [targetPhon, setTargetPhon] = useState<40 | 60 | 80>(60);
  const [testFreq, setTestFreq] = useState<number>(125);
  const [testDb, setTestDb] = useState<number>(60);
  const [isPlaying, setIsPlaying] = useState<'ref' | 'test' | null>(null);
  const [showCurves, setShowCurves] = useState(false);
  const [lastDiff, setLastDiff] = useState<number | null>(null);

  const MIN_FREQ = 20;
  const MAX_FREQ = 10000;
  const width = 700;
  const height = 350;
  const padding = 40;
  const MAX_DB = 110;

  const playTone = async (type: 'ref' | 'test') => {
    if (isPlaying) return;
    
    const ctx = await audioService.init();
    setIsPlaying(type);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    const freq = type === 'ref' ? REF_FREQ : testFreq;
    const db = type === 'ref' ? targetPhon : testDb;
    
    osc.type = 'sine';
    osc.frequency.value = freq;
    
    // Envelope
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(dBToGain(db), now + 0.1);
    gain.gain.setValueAtTime(dBToGain(db), now + 0.6); // Sustain
    gain.gain.linearRampToValueAtTime(0, now + 1.0);

    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + 1.0);

    setTimeout(() => setIsPlaying(null), 1100);
  };

  const checkMatch = () => {
    const curve = CURVES[targetPhon];
    const match = curve.find(p => p.f === testFreq);
    if (!match) return;
    
    // Interpolate if needed, but we picked exact points
    setLastDiff(testDb - match.db);
    setShowCurves(true);
  };

  // --- Graph Helpers ---
  const getX = (freq: number) => padding + freqToX(freq, MIN_FREQ, MAX_FREQ, width - 2 * padding);
  const getY = (db: number) => height - padding - (db / MAX_DB) * (height - 2 * padding);
  
  const renderPath = (phon: number, color: string) => {
      const data = CURVES[phon];
      const d = data.map((p, i) => {
          const x = getX(p.f);
          const y = getY(p.db);
          return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
      }).join(' ');
      return <path d={d} fill="none" stroke={color} strokeWidth="2" strokeDasharray={showCurves ? "0" : "5,5"} opacity={showCurves || phon === targetPhon ? 1 : 0.2} />;
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Controls Bar */}
      <div className="flex flex-wrap gap-4 bg-slate-800 p-4 rounded-xl items-center justify-between">
          <div className="flex items-center gap-4">
              <div className="flex flex-col">
                  <label className="text-xs text-slate-400 font-bold uppercase">Reference Level</label>
                  <div className="flex bg-slate-900 rounded p-1 gap-1 mt-1">
                      {[40, 60, 80].map((p) => (
                          <button 
                            key={p}
                            onClick={() => { setTargetPhon(p as any); setShowCurves(false); setLastDiff(null); }}
                            className={`px-3 py-1 rounded text-xs font-bold transition-colors ${targetPhon === p ? 'bg-sky-500 text-white' : 'text-slate-400 hover:text-white'}`}
                          >
                              {p} Phon
                          </button>
                      ))}
                  </div>
              </div>
              
              <div className="flex flex-col">
                  <label className="text-xs text-slate-400 font-bold uppercase">Test Frequency</label>
                  <div className="flex bg-slate-900 rounded p-1 gap-1 mt-1 overflow-x-auto max-w-[200px] md:max-w-none">
                      {TEST_FREQUENCIES.map((f) => (
                          <button 
                            key={f}
                            onClick={() => { setTestFreq(f); setShowCurves(false); setLastDiff(null); }}
                            className={`px-3 py-1 rounded text-xs font-bold transition-colors whitespace-nowrap ${testFreq === f ? 'bg-red-500 text-white' : 'text-slate-400 hover:text-white'}`}
                          >
                              {f} Hz
                          </button>
                      ))}
                  </div>
              </div>
          </div>

          <div className="flex items-center gap-2">
                <button onClick={() => setShowCurves(!showCurves)} className="text-slate-400 hover:text-white flex items-center gap-1 text-xs border border-slate-600 px-3 py-2 rounded hover:bg-slate-700">
                    <Eye size={14} /> {showCurves ? 'Hide Curves' : 'Reveal Curves'}
                </button>
          </div>
      </div>

      {/* The Graph */}
      <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 shadow-inner relative overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
            {/* Grid */}
            {[63, 125, 250, 500, 1000, 2000, 4000, 8000].map(f => (
                <line key={f} x1={getX(f)} y1={padding} x2={getX(f)} y2={height-padding} stroke="#1e293b" strokeDasharray="2" />
            ))}
            {[0, 20, 40, 60, 80, 100].map(db => (
                <line key={db} x1={padding} y1={getY(db)} x2={width-padding} y2={getY(db)} stroke="#1e293b" />
            ))}

            {/* Labels */}
            <text x={getX(20)} y={height-10} fill="#64748b" fontSize="10" textAnchor="middle">20</text>
            <text x={getX(100)} y={height-10} fill="#64748b" fontSize="10" textAnchor="middle">100</text>
            <text x={getX(1000)} y={height-10} fill="#64748b" fontSize="10" textAnchor="middle">1k</text>
            <text x={getX(10000)} y={height-10} fill="#64748b" fontSize="10" textAnchor="middle">10k</text>
            <text x={10} y={getY(targetPhon)} fill="#38bdf8" fontSize="10" dominantBaseline="middle">{targetPhon}dB</text>

            {/* Curves */}
            {renderPath(80, "#f59e0b")} {/* Amber - Loud */}
            {renderPath(60, "#22c55e")} {/* Green - Medium */}
            {renderPath(40, "#38bdf8")} {/* Blue - Quiet */}

            {/* Reference Point */}
            <circle cx={getX(REF_FREQ)} cy={getY(targetPhon)} r="6" fill="#38bdf8" />
            <text x={getX(REF_FREQ)} y={getY(targetPhon)-15} fill="#38bdf8" fontSize="12" textAnchor="middle" fontWeight="bold">Ref</text>

            {/* Test Point */}
            <line x1={getX(testFreq)} y1={padding} x2={getX(testFreq)} y2={height-padding} stroke="#ef4444" strokeOpacity="0.2" />
            <circle cx={getX(testFreq)} cy={getY(testDb)} r="8" fill="#ef4444" stroke="white" strokeWidth="2" className="cursor-ns-resize transition-all duration-100" />
            <text x={getX(testFreq)} y={getY(testDb)-15} fill="#ef4444" fontSize="12" textAnchor="middle" fontWeight="bold">Test</text>
        </svg>
      </div>

      {/* Interaction Area */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                 <input 
                    type="range" min="0" max="100" step="0.5" 
                    value={testDb}
                    onChange={(e) => setTestDb(parseFloat(e.target.value))}
                    className="flex-1 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-red-500"
                 />
                 <span className="text-red-400 font-mono w-16 text-right">{testDb.toFixed(1)} dB</span>
            </div>
            
            <div className="flex gap-3">
                <button 
                    onClick={() => playTone('ref')}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-400 py-4 rounded-lg font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
                >
                    <span className="text-xs uppercase tracking-wider text-slate-500">Reference</span>
                    <span className="text-lg">{REF_FREQ}Hz</span>
                </button>
                <button 
                    onClick={() => playTone('test')}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-red-400 py-4 rounded-lg font-bold flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
                >
                    <span className="text-xs uppercase tracking-wider text-slate-500">Test Tone</span>
                    <span className="text-lg">{testFreq}Hz</span>
                </button>
            </div>
        </div>

        <div className="bg-slate-800/50 p-6 rounded-xl border border-slate-700 text-center">
             {!showCurves && lastDiff === null ? (
                 <div className="space-y-4">
                     <p className="text-slate-400 text-sm">Adjust the Test Tone dB slider until it sounds <strong>equally loud</strong> to the Reference.</p>
                     <button onClick={checkMatch} className="bg-sky-600 hover:bg-sky-500 text-white px-8 py-3 rounded-full font-bold shadow-lg shadow-sky-500/20 transition-transform active:scale-95">
                         Check My Match
                     </button>
                 </div>
             ) : (
                 <div className="animate-in zoom-in duration-300">
                     <div className="text-3xl font-bold mb-2 text-white">
                         {Math.abs(lastDiff || 0) < 5 ? <span className="text-green-400">Great Match!</span> : <span className="text-amber-400">Keep Trying</span>}
                     </div>
                     <p className="text-slate-300 mb-4">
                         You were <strong className={lastDiff && lastDiff > 0 ? 'text-red-400' : 'text-sky-400'}>{Math.abs(lastDiff || 0).toFixed(1)} dB {lastDiff && lastDiff > 0 ? 'louder' : 'quieter'}</strong> than the ISO standard.
                     </p>
                     <button onClick={() => { setShowCurves(false); setLastDiff(null); }} className="text-sm text-slate-500 hover:text-white flex items-center justify-center gap-2 mx-auto">
                         <RefreshCw size={14} /> Reset Comparison
                     </button>
                 </div>
             )}
        </div>
      </div>
    </div>
  );
};