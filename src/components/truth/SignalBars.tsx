"use client";

import { motion } from "framer-motion";

type Signal = { name: string; score: number; note: string };

function scoreColor(score: number) {
  if (score >= 7) return "#00ff9c";
  if (score >= 4) return "#ffb800";
  return "#ff2d55";
}

export default function SignalBars({ signals }: { signals: Signal[] }) {
  return (
    <div className="space-y-3">
      {signals.map((signal, index) => {
        const color = scoreColor(signal.score);
        return (
          <div key={signal.name} className="group">
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#d9ffec]">
                {signal.name}
              </p>
              <p className="font-mono text-[11px] tabular-nums" style={{ color }}>
                {signal.score}/10
              </p>
            </div>

            <div className="relative h-3.5 w-full overflow-hidden border border-[#1d3a2d] bg-black/50">
              <div
                aria-hidden
                className="absolute inset-0 opacity-40"
                style={{
                  background:
                    "repeating-linear-gradient(90deg, transparent 0 7px, rgba(0,0,0,0.6) 7px 8px)"
                }}
              />
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(signal.score / 10) * 100}%` }}
                transition={{ duration: 0.9, delay: 0.12 + index * 0.09, ease: [0.22, 0.61, 0.36, 1] }}
                className="relative h-full"
                style={{
                  background: `linear-gradient(90deg, ${color}44, ${color})`,
                  boxShadow: `0 0 12px ${color}66`
                }}
              />
            </div>

            <p className="mt-1 text-[11px] leading-4 text-[#6fa08c] transition-colors group-hover:text-[#8fc7ae]">
              {signal.note}
            </p>
          </div>
        );
      })}
    </div>
  );
}
