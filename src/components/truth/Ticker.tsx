"use client";

const PHRASES = [
  "TRUTH SCAN ACTIVE",
  "LIE DETECTION ONLINE",
  "EVIDENCE STREAM SECURED",
  "SEISMOGRAPH CALIBRATED",
  "MISINFORMATION CONTAINMENT ENGAGED",
  "SIGNAL ANALYSIS LIVE",
  "ZERO TRUST MODE",
  "GLITCH FIELD STABLE"
];

export default function Ticker() {
  const row = (
    <div className="flex shrink-0 items-center">
      {PHRASES.map((phrase) => (
        <span
          key={phrase}
          className="flex items-center whitespace-nowrap px-5 font-mono text-[10px] uppercase tracking-[0.3em] text-[#6fa08c]"
        >
          <span className="mr-5 text-[#00ff9c]">◆</span>
          {phrase}
        </span>
      ))}
    </div>
  );

  return (
    <div className="relative z-20 overflow-hidden border-y border-[#12241d] bg-black/55 backdrop-blur-sm">
      <div className="ticker-track py-1.5">
        {row}
        {row}
      </div>
    </div>
  );
}
