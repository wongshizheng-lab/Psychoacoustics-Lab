import React, { useState } from 'react';
import { Section } from './components/ui/Section';
import { EqualLoudness } from './components/EqualLoudness';
import { TimbreExplorer } from './components/TimbreExplorer';
import { MissingFundamental } from './components/MissingFundamental';
import { JNDTester } from './components/JNDTester';
import { GapDetection } from './components/GapDetection';
import { Waves, Ear } from 'lucide-react';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'ch11' | 'ch12'>('ch11');

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <header className="bg-slate-900/50 backdrop-blur-md border-b border-slate-800 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-sky-500 rounded-lg flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Waves className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">Psychoacoustics<span className="text-sky-400">Lab</span></h1>
              <p className="text-xs text-slate-400 font-medium">Interactive Auditory Experiments</p>
            </div>
          </div>
          <nav className="flex gap-1 bg-slate-800 p-1 rounded-lg">
            <button 
              onClick={() => setActiveTab('ch11')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'ch11' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
            >
              Ch 11: Loudness & Pitch
            </button>
            <button 
              onClick={() => setActiveTab('ch12')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'ch12' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
            >
              Ch 12: Diff. Sensitivity
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12">
        {activeTab === 'ch11' && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Section 
              chapter="Chapter 11" 
              title="Equal Loudness Contours" 
              description="Demonstrating the Fletcher-Munson effect. Our ears are less sensitive to bass frequencies at low volumes. Adjust the 100Hz tone until it sounds as loud as the 1000Hz reference."
            >
              <EqualLoudness />
            </Section>

            <Section 
              chapter="Chapter 11" 
              title="Timbre Exploration" 
              description="Timbre is the 'color' of sound. Even at the same pitch and loudness, different waveforms sound distinct because of their harmonic content."
            >
              <TimbreExplorer />
            </Section>

            <Section 
              chapter="Chapter 11" 
              title="The Missing Fundamental" 
              description="A harmonic series creates a strong pitch perception of the fundamental frequency, even if that specific frequency is physically removed from the sound."
            >
              <MissingFundamental />
            </Section>
          </div>
        )}

        {activeTab === 'ch12' && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Section 
              chapter="Chapter 12" 
              title="Just Noticeable Difference (JND)" 
              description="The smallest change in a stimulus that can be detected (Weber's Law). Test your sensitivity to changes in intensity (Loudness) and frequency (Pitch)."
            >
              <JNDTester />
            </Section>

            <Section 
              chapter="Chapter 12" 
              title="Gap Detection Threshold" 
              description="Temporal resolution is the ability to detect rapid changes in sound over time. Can you hear a tiny silence gap inside a burst of noise?"
            >
              <GapDetection />
            </Section>
          </div>
        )}
      </main>

      <footer className="text-center text-slate-600 text-sm py-8 border-t border-slate-800 mt-12">
        <p>Built with React & Web Audio API • 100% Client-side Synthesis</p>
      </footer>
    </div>
  );
};

export default App;