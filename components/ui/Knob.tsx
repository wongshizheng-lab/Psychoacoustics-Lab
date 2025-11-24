import React from 'react';

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
  disabled?: boolean;
}

export const Knob: React.FC<KnobProps> = ({ label, value, min, max, step = 1, unit = '', onChange, disabled }) => {
  return (
    <div className="flex flex-col space-y-2 w-full">
      <div className="flex justify-between text-sm">
        <label className="text-slate-300 font-medium">{label}</label>
        <span className="text-sky-400 font-mono">{value}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        disabled={disabled}
        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
      />
    </div>
  );
};