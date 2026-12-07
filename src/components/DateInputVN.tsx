"use client";

import { useState, useRef, useEffect } from "react";

interface DateInputVNProps {
  value: string;
  onChange: (val: string) => void;
}

export default function DateInputVN({ value, onChange }: DateInputVNProps) {
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");

  const monthRef = useRef<HTMLInputElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split("-");
      setYear(y);
      setMonth(m);
      setDay(d);
    } else if (!value) {
      setYear("");
      setMonth("");
      setDay("");
    }
  }, [value]);

  const emit = (y: string, m: string, d: string) => {
    if (y.length === 4 && m.length === 2 && d.length === 2) {
      onChange(`${y}-${m}-${d}`);
    } else if (!y && !m && !d) {
      onChange("");
    }
  };

  const handleYear = (val: string) => {
    const clean = val.replace(/\D/g, "").slice(0, 4);
    setYear(clean);
    emit(clean, month, day);
    if (clean.length === 4) {
      monthRef.current?.focus();
    }
  };

  const handleMonth = (val: string) => {
    const clean = val.replace(/\D/g, "").slice(0, 2);
    setMonth(clean);
    emit(year, clean, day);
    if (clean.length === 2) {
      dayRef.current?.focus();
    }
  };

  const handleDay = (val: string) => {
    const clean = val.replace(/\D/g, "").slice(0, 2);
    setDay(clean);
    emit(year, month, clean);
  };

  return (
    <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus-within:border-rose-500">
      <input
        type="text"
        inputMode="numeric"
        value={year}
        onChange={(e) => handleYear(e.target.value)}
        placeholder="YYYY"
        maxLength={4}
        className="w-12 text-center font-mono focus:outline-none"
      />
      <span className="text-slate-400">/</span>
      <input
        ref={monthRef}
        type="text"
        inputMode="numeric"
        value={month}
        onChange={(e) => handleMonth(e.target.value)}
        placeholder="MM"
        maxLength={2}
        className="w-8 text-center font-mono focus:outline-none"
      />
      <span className="text-slate-400">/</span>
      <input
        ref={dayRef}
        type="text"
        inputMode="numeric"
        value={day}
        onChange={(e) => handleDay(e.target.value)}
        placeholder="DD"
        maxLength={2}
        className="w-8 text-center font-mono focus:outline-none"
      />
    </div>
  );
}
