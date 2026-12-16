"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export default function ConfidenceGauge({
  value,
  color,
  label = "confidence index"
}: {
  value: number;
  color: string;
  label?: string;
}) {
  const [display, setDisplay] = useState(0);
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const duration = 1400;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * clamped));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clamped]);

  const angle = -90 + (clamped / 100) * 180;
  const arcLength = Math.PI * 78;
  const filled = (clamped / 100) * arcLength;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-[210px]">
        <svg viewBox="0 0 200 118" className="w-full">
          <g transform="translate(100,104)">
            {Array.from({ length: 21 }).map((_, index) => {
              const tickAngle = (-90 + (index / 20) * 180) * (Math.PI / 180);
              const inner = 62;
              const outer = index % 5 === 0 ? 74 : 69;
              const x1 = Math.sin(tickAngle) * inner;
              const y1 = -Math.cos(tickAngle) * inner;
              const x2 = Math.sin(tickAngle) * outer;
              const y2 = -Math.cos(tickAngle) * outer;
              const active = (index / 20) * 100 <= clamped;
              return (
                <line
                  key={index}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={active ? color : "rgba(111,160,140,0.28)"}
                  strokeWidth={index % 5 === 0 ? 2.4 : 1.2}
                  style={active ? { filter: `drop-shadow(0 0 4px ${color})` } : undefined}
                />
              );
            })}

            <path
              d="M -78 0 A 78 78 0 0 1 78 0"
              fill="none"
              stroke="rgba(111,160,140,0.2)"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <motion.path
              d="M -78 0 A 78 78 0 0 1 78 0"
              fill="none"
              stroke={color}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${filled} ${arcLength}`}
              initial={{ strokeDasharray: `0 ${arcLength}` }}
              animate={{ strokeDasharray: `${filled} ${arcLength}` }}
              transition={{ duration: 1.4, ease: [0.22, 0.61, 0.36, 1] }}
              style={{ filter: `drop-shadow(0 0 8px ${color})` }}
            />

            <motion.g
              initial={{ rotate: -90 }}
              animate={{ rotate: angle }}
              transition={{ type: "spring", stiffness: 60, damping: 11, delay: 0.25 }}
              style={{ transformOrigin: "0px 0px" }}
            >
              <line x1="0" y1="0" x2="0" y2="-56" stroke={color} strokeWidth="2.6" style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
              <circle cx="0" cy="-56" r="3.4" fill={color} />
            </motion.g>
            <circle cx="0" cy="0" r="6" fill="#04070a" stroke={color} strokeWidth="2" />
          </g>
        </svg>

        <p className="mt-1 text-center font-mono text-4xl font-black tabular-nums text-glow" style={{ color }}>
          {display}
          <span className="text-lg">%</span>
        </p>
      </div>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.3em] text-[#6fa08c]">{label}</p>
    </div>
  );
}
