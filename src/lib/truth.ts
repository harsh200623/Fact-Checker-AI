export type Source = {
  title: string;
  url: string;
  supports: boolean;
};

export type CredibilityOverview = {
  headline: string;
  short_answer: string;
  confidence_reason: string;
  key_points: string[];
  caveat: string;
};

export type Signal = {
  name: string;
  score: number;
  note: string;
};

export type Verdict = {
  verdict: "CREDIBLE" | "SUSPICIOUS" | "LIKELY FAKE";
  confidence: number;
  summary: string;
  sources: Source[];
  overview?: CredibilityOverview;
  signals: Signal[];
  red_flags: string[];
  positive_indicators: string[];
};

export type SearchResult = {
  title: string;
  url: string;
  snippet: string;
};

export type SearchGroup = {
  query: string;
  results: SearchResult[];
};

export type FetchedSource = {
  title: string;
  url: string;
  domain: string;
  ok: boolean;
  status?: number;
  error?: string;
};

export type StreamEvent = {
  id: number;
  tag: "SYS" | "NET" | "WEB" | "CPU" | "ERR";
  text: string;
  at: string;
};

export type VerdictKey = "CREDIBLE" | "SUSPICIOUS" | "LIKELY FAKE";

export const VERDICT_THEME: Record<
  VerdictKey,
  {
    hex: string;
    dim: string;
    glow: string;
    stamp: string;
    tagline: string;
    console: string;
  }
> = {
  CREDIBLE: {
    hex: "#00ff9c",
    dim: "rgba(0,255,156,0.14)",
    glow: "0 0 24px rgba(0,255,156,0.55), 0 0 80px rgba(0,255,156,0.25)",
    stamp: "VERIFIED",
    tagline: "Signal integrity confirmed. Claim aligns with independent evidence.",
    console: "SIGNAL LOCKED — EVIDENCE CORROBORATED"
  },
  SUSPICIOUS: {
    hex: "#ffb800",
    dim: "rgba(255,184,0,0.14)",
    glow: "0 0 24px rgba(255,184,0,0.55), 0 0 80px rgba(255,184,0,0.22)",
    stamp: "UNVERIFIED",
    tagline: "Partial signal integrity. Evidence is thin, mixed, or unavailable.",
    console: "SIGNAL NOISY — HANDLE WITH CAUTION"
  },
  "LIKELY FAKE": {
    hex: "#ff2d55",
    dim: "rgba(255,45,85,0.16)",
    glow: "0 0 24px rgba(255,45,85,0.6), 0 0 90px rgba(255,45,85,0.3)",
    stamp: "CONTAMINATED",
    tagline: "Signal flagged as hostile. Evidence contradicts or fails to support the claim.",
    console: "ANOMALY DETECTED — CONTAINMENT ADVISED"
  }
};

export const CASE_FILES = [
  "Scientists confirm drinking lemon water cures diabetes overnight.",
  "NASA announces July 2026 asteroid flyby will pass safely outside Earth's orbit.",
  "A viral post claims the U.S. government banned cash transactions starting next month.",
  "Local officials say a bridge closure follows routine safety inspections, not sabotage."
];

export function getDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function hashString(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function directAnswer(result: Verdict, claim: string) {
  const deathSubject = claim
    .trim()
    .match(/^(.+?)\s+(?:has\s+)?(?:died|dead|passed away|is dead)\b/i)?.[1]
    ?.trim();

  if (deathSubject) {
    if (result.verdict === "CREDIBLE") {
      return `Yes, available sources report that ${deathSubject} died.`;
    }
    if (result.verdict === "LIKELY FAKE") {
      return `No, the claim that ${deathSubject} died is not supported by the available sources.`;
    }
    return `The claim that ${deathSubject} died needs caution; the available sources are not fully consistent.`;
  }

  const combined = `${result.summary} ${result.red_flags?.join(" ")} ${result.positive_indicators?.join(" ")}`;
  if (/not died|has not died|alive|living|active/i.test(combined)) {
    return "No, the claim that this person died is not supported by the available sources.";
  }

  if (result.verdict === "CREDIBLE") return "This claim appears credible based on the available sources.";
  if (result.verdict === "LIKELY FAKE") return "No, this claim is likely false based on the available sources.";
  return "This claim needs caution; the available sources do not fully verify it.";
}

export function stampTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(
    now.getSeconds()
  ).padStart(2, "0")}`;
}
