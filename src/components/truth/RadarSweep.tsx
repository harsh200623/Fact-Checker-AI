"use client";

import { hashString } from "@/lib/truth";

type RadarBlip = { id: string; angle: number; radius: number; label: string };

export default function RadarSweep({ results, active }: { results: RadarBlipInput[]; active: boolean }) {
  const blips: RadarBlip[] = results.slice(0, 14).map((item, index) => {
    const hash = hashString(item.url);
    return {
      id: `${index}-${item.url}`,
      angle: (hash + index * 47) % 360,
      radius: 20 + ((hash >> 3) % 27),
      label: item.title
    };
  });

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[280px]">
      <div className="absolute inset-0 rounded-full border border-[#00ff9c]/25 shadow-[inset_0_0_40px_rgba(0,255,156,0.06)]" />
      <div className="absolute inset-[12.5%] rounded-full border border-[#00ff9c]/15" />
      <div className="absolute inset-[25%] rounded-full border border-[#00ff9c]/15" />
      <div className="absolute inset-[37.5%] rounded-full border border-[#00ff9c]/15" />
      <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-[#00ff9c]/10" />
      <div className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-[#00ff9c]/10" />

      {active && (
        <div
          className="radar-sweep absolute inset-0 rounded-full"
          style={{
            background:
              "conic-gradient(from 0deg, rgba(0,255,156,0.4), rgba(0,255,156,0.08) 55deg, transparent 80deg)"
          }}
        />
      )}

      <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00ff9c] shadow-[0_0_10px_rgba(0,255,156,0.9)]" />

      {blips.map((blip) => {
        const rad = (blip.angle * Math.PI) / 180;
        const left = 50 + Math.cos(rad) * blip.radius;
        const top = 50 + Math.sin(rad) * blip.radius;
        return (
          <span
            key={blip.id}
            title={blip.label}
            className="blip absolute h-1.5 w-1.5 rounded-full bg-[#00e5ff] shadow-[0_0_8px_rgba(0,229,255,0.9)]"
            style={{ left: `${left}%`, top: `${top}%` }}
          />
        );
      })}

      <p className="absolute -bottom-1 left-1/2 -translate-x-1/2 translate-y-full whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.24em] text-[#6fa08c]">
        {active ? "sweeping evidence grid" : "sweep idle"}
      </p>
    </div>
  );
}

type RadarBlipInput = {
  url: string;
  title: string;
};
