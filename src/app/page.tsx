"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Cpu,
  Database,
  ExternalLink,
  FileText,
  Globe,
  Radio,
  ScanSearch,
  ShieldCheck,
  Timer,
  TriangleAlert,
  Zap
} from "lucide-react";

import MatrixRain from "@/components/truth/MatrixRain";
import Seismograph from "@/components/truth/Seismograph";
import BootSequence from "@/components/truth/BootSequence";
import ReticleCursor from "@/components/truth/ReticleCursor";
import Ticker from "@/components/truth/Ticker";
import TiltCard from "@/components/truth/TiltCard";
import RadarSweep from "@/components/truth/RadarSweep";
import TerminalLog from "@/components/truth/TerminalLog";
import VerdictStamp from "@/components/truth/VerdictStamp";
import ConfidenceGauge from "@/components/truth/ConfidenceGauge";
import SignalBars from "@/components/truth/SignalBars";
import {
  CASE_FILES,
  VERDICT_THEME,
  directAnswer,
  getDomain,
  stampTime,
  type FetchedSource,
  type SearchGroup,
  type StreamEvent,
  type Verdict,
  type VerdictKey
} from "@/lib/truth";

type Phase = "idle" | "scanning" | "verdict";

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 26 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.55, delay, ease: [0.22, 0.61, 0.36, 1] as const }
});

export default function Home() {
  const [booted, setBooted] = useState(false);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [statusLabel, setStatusLabel] = useState("Standing by");
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [searchGroups, setSearchGroups] = useState<SearchGroup[]>([]);
  const [fetchedSources, setFetchedSources] = useState<FetchedSource[]>([]);
  const [result, setResult] = useState<Verdict | null>(null);
  const [error, setError] = useState("");
  const [panic, setPanic] = useState(14);
  const [shake, setShake] = useState(false);
  const [flash, setFlash] = useState<{ key: number; verdict: VerdictKey } | null>(null);

  const [clock, setClock] = useState("--:--:--");
  const [uptime, setUptime] = useState(0);
  const [telemetry, setTelemetry] = useState({ latency: 21, entropy: 62.4, nodes: 148 });

  const eventSeq = useRef(1);

  const pushEvent = useCallback((tag: StreamEvent["tag"], line: string) => {
    setEvents((current) => [
      ...current.slice(-90),
      { id: eventSeq.current++, tag, text: line, at: stampTime() }
    ]);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setClock(stampTime());
      setUptime((value) => value + 1);
      setTelemetry(() => ({
        latency: phase === "scanning" ? 38 + Math.floor(Math.random() * 64) : 11 + Math.floor(Math.random() * 24),
        entropy: Number((42 + Math.random() * 57).toFixed(1)),
        nodes: 88 + Math.floor(Math.random() * 190)
      }));
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "scanning") return;
    const id = setInterval(() => {
      setPanic((current) => {
        const next = current + (Math.random() - 0.42) * 17;
        return Math.max(10, Math.min(96, next));
      });
    }, 140);
    return () => clearInterval(id);
  }, [phase]);

  const canSubmit = useMemo(
    () => Boolean(text.trim() || url.trim()) && phase !== "scanning",
    [text, url, phase]
  );

  const verdictTheme = result ? VERDICT_THEME[result.verdict] : null;
  const seismoColor = result ? VERDICT_THEME[result.verdict].hex : phase === "scanning" ? "#ffb800" : "#00ff9c";
  const seismoMode = phase === "scanning" ? "scanning" : result ? "verdict" : "idle";

  const totalHits = useMemo(
    () => searchGroups.reduce((sum, group) => sum + group.results.length, 0),
    [searchGroups]
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    setPhase("scanning");
    setResult(null);
    setError("");
    setEvents([]);
    setSearchGroups([]);
    setFetchedSources([]);
    setPanic(14);
    setStatusLabel("Preparing dossier...");
    pushEvent("SYS", "truth scan initiated by operator");
    pushEvent("CPU", "seismograph armed · neural engine spooling");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, url })
      });

      if (!response.body) throw new Error("The server did not return a stream.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const message = JSON.parse(line);

          if (message.type === "status") {
            setStatusLabel(message.label);
            pushEvent("SYS", message.label);
            if (message.query) pushEvent("NET", `probe → ${message.query}`);
          }

          if (message.type === "search_results") {
            const results = message.results || [];
            if (!results.length) continue;
            pushEvent("WEB", `"${message.query}" → ${results.length} hits captured`);
            setSearchGroups((current) => {
              if (current.some((group) => group.query === message.query)) return current;
              return [...current, { query: message.query, results }];
            });
          }

          if (message.type === "fetched_source") {
            const source = message.source;
            if (!source) continue;
            setFetchedSources((current) => {
              if (current.some((item) => item.url === source.url)) return current;
              return [...current, source];
            });
            pushEvent(
              "NET",
              source.ok
                ? `submitted source fetched: ${source.domain}`
                : `submitted source blocked: ${source.error || "unknown"}`
            );
          }

          if (message.type === "result") {
            setStatusLabel("Verdict ready");
            setResult(message.result);
            setPhase("verdict");
            pushEvent("CPU", "verdict synthesized · stamping dossier");
            pushEvent("SYS", "scan complete");
            setFlash({ key: Date.now(), verdict: message.result.verdict });
            setShake(true);
          }

          if (message.type === "error") {
            throw new Error(message.message);
          }
        }
      }
    } catch (caught) {
      setPhase("verdict");
      setStatusLabel("Analysis failed");
      const message = caught instanceof Error ? caught.message : "Something went wrong.";
      setError(message);
      pushEvent("ERR", message);
    }
  }

  const modeChip = {
    idle: { label: "MODE: IDLE", cls: "border-[#1d3a2d] text-[#6fa08c]" },
    scanning: { label: "MODE: SCANNING", cls: "border-[#ffb800]/50 text-[#ffb800]" },
    verdict: { label: "MODE: VERDICT", cls: "border-[#00ff9c]/50 text-[#00ff9c]" }
  }[phase];

  return (
    <>
      <MatrixRain intensity={phase === "scanning" ? 1 : 0.35} />
      <ReticleCursor />
      {!booted && <BootSequence onDone={() => setBooted(true)} />}
      <div aria-hidden className="scan-sweep" />

      {flash && (
        <div
          key={flash.key}
          aria-hidden
          className="alarm-flash pointer-events-none fixed inset-0 z-[60]"
          style={{
            background: `radial-gradient(ellipse at center, ${VERDICT_THEME[flash.verdict].dim} 0%, transparent 62%)`
          }}
        />
      )}

      <motion.main
        initial={{ opacity: 0 }}
        animate={{ opacity: booted ? 1 : 0.25 }}
        transition={{ duration: 0.7 }}
        className="relative z-10 flex min-h-screen flex-col"
      >
        <div
          className={shake ? "shake" : undefined}
          onAnimationEnd={(event) => {
            if (event.animationName === "shake-hard") setShake(false);
          }}
        >
          <Ticker />

          <header className="mx-auto flex w-full max-w-[1500px] flex-col gap-4 px-4 pb-5 pt-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-[#00ff9c]">
                ▲ verity lab // misinformation division
              </p>
              <h1
                className="glitch flicker mt-2 font-black uppercase leading-[0.9] tracking-tight text-[#d9ffec]"
                data-text="FACT CHECK AI"
                style={{ fontSize: "clamp(2.1rem, 5.2vw, 3.9rem)", fontFamily: "var(--font-display-override)" }}
              >
                FACT CHECK AI
              </h1>
              <p className="mt-2 max-w-xl font-mono text-[11px] leading-5 text-[#6fa08c]">
                Feed a claim into the chamber. Watch the polygraph panic while open-web evidence is swept,
                then receive a glitch-stamped credibility verdict.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="live-dot mr-1 inline-block h-2 w-2 rounded-full bg-[#00ff9c]" />
              <span className="border border-[#00ff9c]/40 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.22em] text-[#00ff9c]">
                live
              </span>
              <span className="border border-[#1d3a2d] px-2.5 py-1 font-mono text-[10px] tabular-nums tracking-[0.22em] text-[#6fa08c]">
                {clock} UTC+5:30
              </span>
              <span className="border border-[#1d3a2d] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.22em] text-[#6fa08c]">
                engine: neural-9
              </span>
              <span className={`border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.22em] ${modeChip.cls}`}>
                {modeChip.label}
              </span>
            </div>
          </header>

          <div className="mx-auto grid w-full max-w-[1500px] gap-5 px-4 pb-6 sm:px-6 lg:grid-cols-[430px_minmax(0,1fr)]">
            {/* ============ INTAKE CONSOLE ============ */}
            <TiltCard className="h-fit">
              <section className="panel panel-notch hud-corner p-5">
                <div className="mb-4 flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#00ff9c]">
                    ▚ subject intake
                  </p>
                  <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#3a5a4c]">
                    ch-01 // input
                  </span>
                </div>

                <form onSubmit={onSubmit} className="space-y-5">
                  <label className="block">
                    <span className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#6fa08c]">
                      claim / headline / article text
                    </span>
                    <textarea
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                      onKeyDown={(event) => {
                        if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                          event.currentTarget.form?.requestSubmit();
                        }
                      }}
                      placeholder="Paste the suspicious claim here…"
                      spellCheck={false}
                      className="term-scroll min-h-40 w-full resize-y border border-[#1d3a2d] bg-black/60 p-4 font-mono text-[13px] leading-6 text-[#d9ffec] transition placeholder:text-[#2c4a3d] focus:border-[#00ff9c] focus:shadow-[0_0_24px_rgba(0,255,156,0.18)]"
                    />
                    <span className="mt-1 block text-right font-mono text-[9px] tabular-nums text-[#3a5a4c]">
                      {text.trim() ? text.trim().split(/\s+/).length : 0} words · {text.length} chars · ctrl+↵ to scan
                    </span>
                  </label>

                  <label className="block">
                    <span className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#6fa08c]">
                      or article url
                    </span>
                    <div className="relative">
                      <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3a5a4c]" />
                      <input
                        value={url}
                        onChange={(event) => setUrl(event.target.value)}
                        placeholder="https://news-site.example/story"
                        spellCheck={false}
                        className="h-12 w-full border border-[#1d3a2d] bg-black/60 pl-10 pr-4 font-mono text-[13px] text-[#d9ffec] transition placeholder:text-[#2c4a3d] focus:border-[#00ff9c] focus:shadow-[0_0_24px_rgba(0,255,156,0.18)]"
                      />
                    </div>
                  </label>

                  <div>
                    <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#6fa08c]">
                      case files // quick load
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {CASE_FILES.map((claim, index) => (
                        <button
                          key={claim}
                          type="button"
                          onClick={() => setText(claim)}
                          className="group border border-[#1d3a2d] bg-black/40 px-3 py-2.5 text-left font-mono text-[10.5px] leading-4 text-[#9ed3ba] transition hover:border-[#00ff9c] hover:bg-[#00ff9c] hover:text-black hover:shadow-[0_0_18px_rgba(0,255,156,0.35)]"
                        >
                          <span className="mb-1 block text-[8.5px] uppercase tracking-[0.22em] text-[#3a5a4c] group-hover:text-black/60">
                            file_{String(index + 1).padStart(2, "0")}
                          </span>
                          {claim}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className={`charge-btn flex h-14 w-full items-center justify-center gap-3 border font-black uppercase tracking-[0.22em] transition-all duration-200 ${
                      canSubmit
                        ? "border-[#00ff9c] bg-[#00ff9c] text-black shadow-[0_0_28px_rgba(0,255,156,0.4)] hover:-translate-y-0.5 hover:shadow-[0_0_42px_rgba(0,255,156,0.55)]"
                        : "cursor-not-allowed border-[#1d3a2d] bg-[#0a1a12] text-[#3a5a4c]"
                    }`}
                    style={{ fontFamily: "var(--font-display-override)" }}
                  >
                    <ScanSearch className="h-5 w-5" />
                    {phase === "scanning" ? "scanning chamber…" : "run truth scan"}
                  </button>

                  {phase === "scanning" && (
                    <div>
                      <div className="mb-1 flex justify-between font-mono text-[9px] uppercase tracking-[0.22em] text-[#6fa08c]">
                        <span>suspicion oscillator</span>
                        <span className="tabular-nums text-[#ffb800]">{Math.round(panic)}%</span>
                      </div>
                      <div className="relative h-2 overflow-hidden border border-[#1d3a2d] bg-black/60">
                        <div className="wobble-bar absolute inset-y-0 left-0 bg-gradient-to-r from-[#00ff9c] via-[#ffb800] to-[#ff2d55]" />
                      </div>
                    </div>
                  )}
                </form>
              </section>
            </TiltCard>

            {/* ============ ANALYSIS ARENA ============ */}
            <div className="flex min-w-0 flex-col gap-5">
              {/* Polygraph */}
              <motion.section {...rise(0.05)} className="panel panel-notch hud-corner p-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-[#00ff9c]">
                    <Activity className="h-3.5 w-3.5" /> polygraph // channel-01
                  </p>
                  <span
                    className="border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em]"
                    style={{
                      borderColor: `${seismoColor}55`,
                      color: seismoColor
                    }}
                  >
                    {seismoMode === "idle" ? "calm" : seismoMode === "scanning" ? `stress ${Math.round(panic)}%` : "locked"}
                  </span>
                </div>
                <div className="relative h-[130px] w-full overflow-hidden border border-[#12241d] bg-black/70">
                  <Seismograph mode={seismoMode} panic={panic} color={seismoColor} />
                </div>
              </motion.section>

              {/* Idle hero */}
              {phase === "idle" && !error && (
                <motion.section {...rise(0.15)} className="panel panel-notch flex min-h-[340px] flex-col items-center justify-center p-8 text-center">
                  <div className="relative mb-6">
                    <span className="absolute inset-0 -m-4 animate-ping rounded-full border border-[#00ff9c]/20" />
                    <ScanSearch className="h-16 w-16 text-[#00ff9c] drop-shadow-[0_0_18px_rgba(0,255,156,0.6)]" strokeWidth={1.2} />
                  </div>
                  <h2 className="font-mono text-sm font-bold uppercase tracking-[0.3em] text-[#d9ffec]">
                    no subject in chamber
                  </h2>
                  <p className="mt-3 max-w-md font-mono text-[11px] leading-5 text-[#6fa08c]">
                    Load a claim or article URL, then pull the trigger. The terminal will sweep the open web,
                    interrogate every source, and stamp the truth — no mercy for misinformation.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    {["web corroboration", "signal analysis", "glitch verdict"].map((chip) => (
                      <span
                        key={chip}
                        className="border border-[#1d3a2d] px-3 py-1 font-mono text-[9px] uppercase tracking-[0.24em] text-[#6fa08c]"
                      >
                        ◆ {chip}
                      </span>
                    ))}
                  </div>
                </motion.section>
              )}

              {/* Scanning state */}
              {phase === "scanning" && (
                <>
                  <motion.section {...rise(0.1)} className="panel panel-notch p-5">
                    <div className="grid gap-6 sm:grid-cols-[260px_minmax(0,1fr)]">
                      <div className="flex flex-col items-center gap-5">
                        <RadarSweep
                          active
                          results={searchGroups.flatMap((group) => group.results)}
                        />
                        <div className="w-full">
                          <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.24em] text-[#6fa08c]">
                            current operation
                          </p>
                          <p className="break-words font-mono text-[12px] leading-5 text-[#ffb800]">
                            ▸ {statusLabel}
                          </p>
                        </div>
                      </div>
                      <div className="min-w-0">
                        <TerminalLog events={events} loading />
                      </div>
                    </div>
                  </motion.section>

                  {(searchGroups.length > 0 || fetchedSources.length > 0) && (
                    <motion.section {...rise(0.18)} className="panel panel-notch p-5">
                      <p className="mb-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-[#00e5ff]">
                        <Radio className="h-3.5 w-3.5" /> evidence feed
                        <span className="ml-auto text-[9px] tracking-[0.2em] text-[#3a5a4c]">
                          {totalHits} hits · {searchGroups.length} probes
                        </span>
                      </p>

                      {fetchedSources.map((source) => (
                        <a
                          key={source.url}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`mb-2 flex items-center gap-3 border px-3 py-2.5 transition ${
                            source.ok
                              ? "border-[#00ff9c]/30 hover:bg-[#00ff9c]/5"
                              : "border-[#ff2d55]/40 hover:bg-[#ff2d55]/5"
                          }`}
                        >
                          <FileText className={`h-4 w-4 shrink-0 ${source.ok ? "text-[#00ff9c]" : "text-[#ff2d55]"}`} />
                          <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#d9ffec]">
                            {source.title || source.url}
                          </span>
                          <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.18em] text-[#6fa08c]">
                            {source.ok ? "fetched" : "blocked"}
                          </span>
                        </a>
                      ))}

                      <div className="space-y-3">
                        {searchGroups.map((group) => (
                          <div key={group.query}>
                            <p className="mb-1.5 break-words font-mono text-[10.5px] text-[#b967ff]">
                              ▸ query: “{group.query}”
                            </p>
                            <div className="divide-y divide-[#12241d] border border-[#12241d] bg-black/40">
                              {group.results.map((item, resultIndex) => (
                                <a
                                  key={`${group.query}-${resultIndex}-${item.url}`}
                                  href={item.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 transition hover:bg-[#00ff9c]/5"
                                >
                                  <span className="min-w-0 truncate font-mono text-[11px] text-[#9ed3ba]">
                                    {item.title}
                                  </span>
                                  <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.14em] text-[#3a5a4c]">
                                    {getDomain(item.url)}
                                  </span>
                                </a>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.section>
                  )}
                </>
              )}

              {/* Error state */}
              {error && (
                <motion.section {...rise(0.1)} className="panel panel-notch hud-corner border-[#ff2d55]/50 p-6">
                  <p className="glitch glitch-hard font-mono text-2xl font-black uppercase text-[#ff2d55]" data-text="SIGNAL LOST">
                    SIGNAL LOST
                  </p>
                  <p className="mt-3 break-words border border-[#ff2d55]/40 bg-[#ff2d55]/5 p-3 font-mono text-[12px] leading-5 text-[#ffb3c0]">
                    {error}
                  </p>
                  <div className="mt-4 h-36">
                    <TerminalLog events={events} loading={false} />
                  </div>
                </motion.section>
              )}

              {/* Verdict state */}
              {phase === "verdict" && result && verdictTheme && !error && (
                <div className="flex flex-col gap-5">
                  <motion.section {...rise(0.05)} className="panel panel-notch relative overflow-hidden p-6 sm:p-8">
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-0 opacity-60"
                      style={{
                        background: `radial-gradient(ellipse 70% 60% at 50% 0%, ${verdictTheme.dim}, transparent 65%)`
                      }}
                    />
                    <div className="relative flex flex-col items-center gap-6">
                      <VerdictStamp verdict={result.verdict} />
                      <p className="text-center font-mono text-[11px] uppercase tracking-[0.26em]" style={{ color: verdictTheme.hex }}>
                        {verdictTheme.console}
                      </p>
                      <div className="w-full max-w-2xl border border-[#1d3a2d] bg-black/70 p-4 font-mono text-[12.5px] leading-6 text-[#d9ffec]">
                        <span style={{ color: verdictTheme.hex }}>&gt; </span>
                        {directAnswer(result, text || url)}
                        <span className="caret-blink ml-1 inline-block h-3.5 w-2 align-middle" style={{ background: verdictTheme.hex }} />
                      </div>
                      <p className="max-w-2xl text-center font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#6fa08c]">
                        {verdictTheme.tagline}
                      </p>
                    </div>
                  </motion.section>

                  <motion.section {...rise(0.2)} className="panel panel-notch p-6">
                    <div className="flex flex-col gap-7 xl:flex-row xl:items-start">
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[10px] uppercase tracking-[0.3em]" style={{ color: verdictTheme.hex }}>
                          ▚ credibility dossier
                        </p>
                        <h3
                          className="mt-2 text-2xl font-black leading-tight text-[#d9ffec] sm:text-3xl"
                          style={{ fontFamily: "var(--font-display-override)" }}
                        >
                          {result.overview?.headline || "Audit complete"}
                        </h3>
                        <p className="mt-3 text-[15px] font-bold leading-7 text-[#d9ffec]">
                          {result.overview?.short_answer || result.summary}
                        </p>
                        <p className="mt-2 text-[12.5px] leading-6 text-[#6fa08c]">
                          {result.overview?.confidence_reason}
                        </p>
                        <p className="mt-4 border border-[#1d3a2d] bg-black/50 p-3 text-[12px] leading-6 text-[#9ed3ba]">
                          <span className="mr-2 font-mono text-[9px] uppercase tracking-[0.22em] text-[#3a5a4c]">
                            analyst summary
                          </span>
                          <br />
                          {result.summary}
                        </p>

                        {result.overview?.key_points && result.overview.key_points.length > 0 && (
                          <ul className="mt-4 space-y-2">
                            {result.overview.key_points.map((point, index) => (
                              <li key={`${index}-${point}`} className="flex gap-2.5 border border-[#12241d] bg-black/40 px-3 py-2 text-[12px] leading-5 text-[#9ed3ba]">
                                <span className="shrink-0 font-mono" style={{ color: verdictTheme.hex }}>▸</span>
                                <span className="min-w-0">{point}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {result.overview?.caveat && (
                          <p className="mt-4 border-t border-[#12241d] pt-3 font-mono text-[10px] leading-5 text-[#3a5a4c]">
                            ⚠ {result.overview.caveat}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 xl:w-[250px]">
                        <ConfidenceGauge value={result.confidence} color={verdictTheme.hex} />
                      </div>
                    </div>
                  </motion.section>

                  <motion.section {...rise(0.32)} className="panel panel-notch p-6">
                    <p className="mb-5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-[#00ff9c]">
                      <Zap className="h-3.5 w-3.5" /> signal decomposition
                    </p>
                    <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
                      <SignalBars signals={result.signals.slice(0, 3)} />
                      <SignalBars signals={result.signals.slice(3)} />
                    </div>
                  </motion.section>

                  <motion.section {...rise(0.42)} className="grid gap-5 md:grid-cols-2">
                    <div className="panel panel-notch p-5">
                      <p className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.28em] text-[#ff2d55]">
                        <TriangleAlert className="h-3.5 w-3.5" /> red flags
                        <span className="ml-auto text-[#3a5a4c]">{result.red_flags.length}</span>
                      </p>
                      <ul className="space-y-2">
                        {result.red_flags.map((flag, index) => (
                          <li
                            key={`${index}-${flag}`}
                            className="flex gap-2.5 border-l-2 border-[#ff2d55]/60 bg-[#ff2d55]/5 px-3 py-2 text-[12px] leading-5 text-[#ffb3c0]"
                          >
                            <span className="min-w-0">{flag}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="panel panel-notch p-5">
                      <p className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.28em] text-[#00ff9c]">
                        <ShieldCheck className="h-3.5 w-3.5" /> positive indicators
                        <span className="ml-auto text-[#3a5a4c]">{result.positive_indicators.length}</span>
                      </p>
                      {result.positive_indicators.length ? (
                        <ul className="space-y-2">
                          {result.positive_indicators.map((indicator, index) => (
                            <li
                              key={`${index}-${indicator}`}
                              className="flex gap-2.5 border-l-2 border-[#00ff9c]/60 bg-[#00ff9c]/5 px-3 py-2 text-[12px] leading-5 text-[#9ed3ba]"
                            >
                              <span className="min-w-0">{indicator}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="border border-dashed border-[#1d3a2d] px-3 py-4 text-center font-mono text-[11px] text-[#3a5a4c]">
                          &mdash; none recorded for this claim
                        </p>
                      )}
                    </div>
                  </motion.section>

                  {result.sources?.length > 0 && (
                    <motion.section {...rise(0.52)} className="panel panel-notch p-5">
                      <p className="mb-4 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.3em] text-[#00e5ff]">
                        <Database className="h-3.5 w-3.5" /> interrogated sources
                        <span className="ml-auto text-[#3a5a4c]">{result.sources.length} total</span>
                      </p>
                      <div className="term-scroll max-h-96 space-y-2.5 overflow-y-auto pr-1">
                        {result.sources.map((source, index) => (
                          <a
                            key={`${index}-${source.url}`}
                            href={source.url}
                            target="_blank"
                            rel="noreferrer"
                            className="group flex items-start gap-3 border border-[#12241d] bg-black/40 p-3.5 transition hover:border-[#00e5ff]/50 hover:bg-[#00e5ff]/5"
                          >
                            <span
                              className={`shrink-0 border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.16em] ${
                                source.supports
                                  ? "border-[#00ff9c]/50 text-[#00ff9c]"
                                  : "border-[#ff2d55]/50 text-[#ff2d55]"
                              }`}
                            >
                              {source.supports ? "supports" : "contradicts"}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block break-words text-[13px] font-bold leading-5 text-[#d9ffec] transition group-hover:text-[#00e5ff]">
                                {source.title}
                              </span>
                              <span className="mt-1 block break-all font-mono text-[10px] text-[#3a5a4c]">
                                {getDomain(source.url)}
                              </span>
                            </span>
                            <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-[#3a5a4c] transition group-hover:text-[#00e5ff]" />
                          </a>
                        ))}
                      </div>
                    </motion.section>
                  )}

                  <motion.section {...rise(0.6)} className="panel panel-notch p-5">
                    <div className="h-[190px]">
                      <TerminalLog events={events} loading={false} />
                    </div>
                  </motion.section>
                </div>
              )}
            </div>
          </div>

          {/* ============ TELEMETRY STRIP ============ */}
          <div className="mx-auto w-full max-w-[1500px] px-4 pb-8 sm:px-6">
            <div className="panel grid grid-cols-2 divide-[#12241d] font-mono sm:grid-cols-4 sm:divide-x">
              {[
                { icon: Timer, label: "link latency", value: `${telemetry.latency}ms` },
                { icon: Database, label: "packets", value: String(events.length) },
                { icon: Cpu, label: "entropy", value: `${telemetry.entropy}%` },
                { icon: Activity, label: "uptime", value: `${String(Math.floor(uptime / 60)).padStart(2, "0")}:${String(uptime % 60).padStart(2, "0")}` }
              ].map((stat) => (
                <div key={stat.label} className="flex items-center gap-3 px-4 py-3">
                  <stat.icon className="h-4 w-4 shrink-0 text-[#00ff9c]" />
                  <div className="min-w-0">
                    <p className="truncate text-[9px] uppercase tracking-[0.22em] text-[#3a5a4c]">{stat.label}</p>
                    <p className="tabular-nums text-[13px] font-bold text-[#d9ffec]">{stat.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <footer className="mt-auto border-t border-[#12241d] bg-black/50">
            <div className="mx-auto flex w-full max-w-[1500px] flex-col items-center justify-between gap-2 px-4 py-4 font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#3a5a4c] sm:flex-row sm:px-6">
              <p>fact check ai v2.0.26 — automated heuristics ≠ ground truth</p>
              <p>always verify against the linked sources before sharing</p>
            </div>
          </footer>
        </div>
      </motion.main>
    </>
  );
}
