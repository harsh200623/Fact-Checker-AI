"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const BOOT_LINES = [
  "FACT CHECK AI OS v2.0.26 — KERNEL LOADED",
  "MOUNTING /dev/evidence ........................ OK",
  "CALIBRATING LIE-DETECTION SEISMOGRAPH ......... OK",
  "SPOOLING NEURAL VERIFICATION ENGINE ........... OK",
  "OPENING SECURE LINK TO OPEN-WEB SENSORS ....... OK",
  "ARMING GLITCH CONTAINMENT FIELD ............... OK",
  "ALL SYSTEMS NOMINAL. FACT CHECK PROTOCOL READY."
];

export default function BootSequence({ onDone }: { onDone: () => void }) {
  const [visible, setVisible] = useState(true);
  const [shown, setShown] = useState(0);
  const finishedRef = useRef(false);

  const dismiss = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setVisible(false);
    setTimeout(onDone, 480);
  };

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    BOOT_LINES.forEach((_, index) => {
      timers.push(
        setTimeout(() => {
          if (!finishedRef.current) setShown(index + 1);
        }, 240 * index + 260)
      );
    });
    timers.push(setTimeout(dismiss, 240 * BOOT_LINES.length + 1150));

    const onKey = () => dismiss();
    window.addEventListener("keydown", onKey);

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="boot"
          role="presentation"
          onClick={dismiss}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#020406]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, filter: "blur(6px)" }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        >
          <div className="w-[min(620px,88vw)] border border-[#00ff9c]/25 bg-black/60 p-5 font-mono text-[13px] leading-7 text-[#00ff9c] shadow-[0_0_60px_rgba(0,255,156,0.12)] sm:p-7">
            <p className="mb-3 text-[11px] uppercase tracking-[0.3em] text-[#6fa08c]">
              verity lab // cold boot
            </p>
            {BOOT_LINES.slice(0, shown).map((line) => (
              <motion.p
                key={line}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.18 }}
                className="break-words"
              >
                <span className="text-[#0a4d33]">$</span> {line}
              </motion.p>
            ))}
            <span className="caret-blink mt-1 inline-block h-4 w-2.5 bg-[#00ff9c]" />
            <div className="mt-5 h-1.5 w-full bg-[#00ff9c]/10">
              <div className="boot-progress h-full bg-[#00ff9c] shadow-[0_0_12px_rgba(0,255,156,0.8)]" />
            </div>
            <p className="mt-3 text-center text-[10px] uppercase tracking-[0.28em] text-[#6fa08c]">
              click or press any key to skip
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
