"use client";

import { useEffect, useRef } from "react";

export default function MatrixRain({ intensity = 0.4 }: { intensity?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intensityRef = useRef(intensity);

  useEffect(() => {
    intensityRef.current = intensity;
  }, [intensity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let columns: number[] = [];
    const fontSize = 14;
    const glyphs = "アイウエオカキクケコサシスセソ01ﾊﾋﾌﾍﾎ$#%&@<>/\\=+".split("");

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.ceil(window.innerWidth / fontSize);
      columns = Array.from({ length: count }, () => Math.floor(Math.random() * -120));
    };

    resize();
    window.addEventListener("resize", resize);

    let last = 0;
    const draw = (time: number) => {
      raf = requestAnimationFrame(draw);
      if (time - last < 66) return;
      last = time;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.fillStyle = "rgba(4, 7, 10, 0.16)";
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${fontSize}px ui-monospace, monospace`;

      const boost = intensityRef.current;
      for (let i = 0; i < columns.length; i += 1) {
        const char = glyphs[Math.floor(Math.random() * glyphs.length)];
        const x = i * fontSize;
        const y = columns[i] * fontSize;
        const hot = Math.random() < 0.02 + 0.05 * boost;
        ctx.fillStyle = hot
          ? "rgba(217, 255, 236, 0.95)"
          : `rgba(0, 255, 156, ${0.14 + 0.34 * boost})`;
        ctx.fillText(char, x, y);
        if (y > h && Math.random() > 0.972) columns[i] = 0;
        columns[i] += 1;
      }
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 opacity-[0.15]"
    />
  );
}
