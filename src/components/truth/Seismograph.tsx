"use client";

import { useEffect, useRef } from "react";

type SeismoMode = "idle" | "scanning" | "verdict";

type SeismographProps = {
  mode: SeismoMode;
  panic: number;
  color: string;
};

export default function Seismograph({ mode, panic, color }: SeismographProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef(mode);
  const panicRef = useRef(panic);
  const colorRef = useRef(color);

  useEffect(() => {
    modeRef.current = mode;
    panicRef.current = panic;
    colorRef.current = color;
  }, [mode, panic, color]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let buffer: number[] = [];
    let phase = 0;
    let decay = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (w < 10 || h < 10) return;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buffer = new Array(Math.max(60, Math.floor(w / 3))).fill(0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    let last = 0;
    const draw = (time: number) => {
      raf = requestAnimationFrame(draw);
      if (time - last < 28) return;
      last = time;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      if (w < 10 || h < 10) return;
      const mid = h / 2;
      const currentMode = modeRef.current;
      const currentPanic = panicRef.current;

      phase += 0.32;
      let amp = 0;

      if (currentMode === "idle") {
        amp = Math.sin(phase * 0.7) * 3 + (Math.random() - 0.5) * 2.4;
      } else if (currentMode === "scanning") {
        const p = Math.max(6, currentPanic) / 100;
        amp = Math.sin(phase * 2.4) * (2 + p * 14) + (Math.random() - 0.5) * (2 + p * 20);
        if (Math.random() < 0.015 + p * 0.09) {
          amp += (Math.random() - 0.35) * 40 * (0.4 + p);
        }
      } else {
        decay = Math.min(1, decay + 0.03);
        amp = (1 - decay) * 26 + Math.sin(phase) * (1 - decay) * 10 + (Math.random() - 0.5) * 1.6;
      }

      buffer.push(amp);
      const maxBuffer = Math.max(60, Math.floor(w / 3));
      if (buffer.length > maxBuffer) buffer.shift();

      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(0, 255, 156, 0.07)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 26) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 18) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const lineColor = colorRef.current;
      const step = w / Math.max(1, buffer.length - 1);

      ctx.beginPath();
      ctx.moveTo(0, mid);
      buffer.forEach((value, index) => {
        const x = index * step;
        const y = mid - Math.max(-mid + 6, Math.min(mid - 6, value));
        ctx.lineTo(x, y);
      });
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.8;
      ctx.shadowColor = lineColor;
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const headValue = buffer[buffer.length - 1] || 0;
      const headY = mid - Math.max(-mid + 6, Math.min(mid - 6, headValue));
      ctx.beginPath();
      ctx.arc(w - 4, headY, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = lineColor;
      ctx.shadowColor = lineColor;
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.shadowBlur = 0;
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="absolute inset-0" />;
}
