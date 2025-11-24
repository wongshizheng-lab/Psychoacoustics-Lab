import React from 'react';

interface SectionProps {
  title: string;
  description: string;
  chapter: string;
  children: React.ReactNode;
}

export const Section: React.FC<SectionProps> = ({ title, description, chapter, children }) => {
  return (
    <section className="mb-12 border-b border-slate-700 pb-12 last:border-0">
      <div className="mb-6">
        <span className="text-xs font-bold uppercase tracking-wider text-sky-400 mb-1 block">
          {chapter}
        </span>
        <h2 className="text-2xl font-bold text-white mb-2">{title}</h2>
        <p className="text-slate-400 max-w-2xl">{description}</p>
      </div>
      <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 shadow-sm">
        {children}
      </div>
    </section>
  );
};