"use client";

import { motion } from "framer-motion";
import { VERDICT_THEME, type VerdictKey } from "@/lib/truth";

export default function VerdictStamp({ verdict, label }: { verdict: VerdictKey; label?: string }) {
  const theme = VERDICT_THEME[verdict];

  return (
    <motion.div
      initial={{ scale: 2.8, opacity: 0, rotate: -18 }}
      animate={{ scale: 1, opacity: 1, rotate: -7 }}
      transition={{ type: "spring", stiffness: 210, damping: 16, delay: 0.12 }}
      className="relative mx-auto w-fit"
    >
      <div
        className="stamp-shadow relative px-6 py-3 sm:px-10 sm:py-4"
        style={{
          color: theme.hex,
          background: `linear-gradient(135deg, ${theme.dim}, transparent 60%)`,
          border: `4px solid ${theme.hex}`
        }}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            background:
              "repeating-linear-gradient(to bottom, transparent 0 3px, rgba(0,0,0,0.55) 3px 4px)"
          }}
        />
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.34em] opacity-80">
          {label || "detector verdict"}
        </p>
        <p
          className="glitch glitch-hard font-black uppercase leading-none tracking-tight text-glow"
          data-text={verdict}
          style={{
            fontSize: "clamp(2.4rem, 7vw, 4.4rem)",
            fontFamily: "var(--font-display-override)"
          }}
        >
          {verdict}
        </p>
      </div>
    </motion.div>
  );
}
