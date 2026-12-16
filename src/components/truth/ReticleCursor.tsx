"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

export default function ReticleCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pressed, setPressed] = useState(false);

  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const ringX = useSpring(x, { stiffness: 320, damping: 26, mass: 0.6 });
  const ringY = useSpring(y, { stiffness: 320, damping: 26, mass: 0.6 });

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const enableFrame = requestAnimationFrame(() => setEnabled(true));

    const onMove = (event: MouseEvent) => {
      x.set(event.clientX);
      y.set(event.clientY);
      setVisible(true);
    };
    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => setVisible(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    document.documentElement.addEventListener("mouseleave", onLeave);

    return () => {
      cancelAnimationFrame(enableFrame);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [x, y]);

  if (!enabled) return null;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[95]">
      <motion.div
        className="absolute"
        style={{ x: ringX, y: ringY, opacity: visible ? 1 : 0 }}
      >
        <motion.div
          animate={{ scale: pressed ? 0.72 : 1, rotate: pressed ? 45 : 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 22 }}
          className="relative -left-4 -top-4 h-8 w-8"
        >
          <span className="absolute inset-0 rounded-full border border-[#00ff9c]/70 shadow-[0_0_12px_rgba(0,255,156,0.35)]" />
          <span className="absolute left-1/2 top-[-5px] h-[9px] w-px -translate-x-1/2 bg-[#00ff9c]/80" />
          <span className="absolute left-1/2 bottom-[-5px] h-[9px] w-px -translate-x-1/2 bg-[#00ff9c]/80" />
          <span className="absolute top-1/2 left-[-5px] w-[9px] h-px -translate-y-1/2 bg-[#00ff9c]/80" />
          <span className="absolute top-1/2 right-[-5px] w-[9px] h-px -translate-y-1/2 bg-[#00ff9c]/80" />
        </motion.div>
      </motion.div>
      <motion.div
        className="absolute -ml-[2px] -mt-[2px] h-1 w-1 rounded-full bg-[#00ff9c] shadow-[0_0_8px_rgba(0,255,156,0.9)]"
        style={{ x, y, opacity: visible ? 1 : 0 }}
      />
    </div>
  );
}
