import { NextRequest } from "next/server";
import ZAI from "z-ai-web-dev-sdk";

export const runtime = "nodejs";
export const maxDuration = 120;

type AnalyzeRequest = {
  text?: string;
  url?: string;
};

type SearchResult = {
  title: string;
  url: string;
  snippet: string;
};

type SearchEvidence = {
  query: string;
  results: SearchResult[];
};

type FetchedSource = {
  title: string;
  url: string;
  domain: string;
  ok: boolean;
  status?: number;
  error?: string;
};

type VerdictResult = {
  verdict: "CREDIBLE" | "SUSPICIOUS" | "LIKELY FAKE";
  confidence: number;
  summary: string;
  sources: Array<{ title: string; url: string; supports: boolean }>;
  overview?: CredibilityOverview;
  signals: Array<{ name: string; score: number; note: string }>;
  red_flags: string[];
  positive_indicators: string[];
};

type CredibilityOverview = {
  headline: string;
  short_answer: string;
  confidence_reason: string;
  key_points: string[];
  caveat: string;
};

const SYSTEM_PROMPT = `You are a rigorous, neutral fact-verification engine called Verity Lab.
Assess the credibility of a submitted claim by reasoning ONLY over the provided search evidence.
Do not editorialize, speculate beyond the evidence, or fabricate evidence.
Never assign CREDIBLE to a claim with zero direct corroborating evidence.
If evidence is missing or mixed, use SUSPICIOUS. If evidence contradicts or debunks the claim, use "LIKELY FAKE".
Return ONLY a valid JSON object with exactly this shape (no markdown, no commentary):
{
  "verdict": "CREDIBLE" | "SUSPICIOUS" | "LIKELY FAKE",
  "confidence": <integer 0-100>,
  "summary": "<2-4 sentence evidence-based summary>",
  "sources": [{"title": "<title>", "url": "<exact url from evidence>", "supports": <boolean>}],
  "signals": [
    {"name": "Emotional Language", "score": <0-10>, "note": "<short reason>"},
    {"name": "Source Quality", "score": <0-10>, "note": "<short reason>"},
    {"name": "Logical Consistency", "score": <0-10>, "note": "<short reason>"},
    {"name": "Factual Accuracy", "score": <0-10>, "note": "<short reason>"},
    {"name": "Bias Indicators", "score": <0-10>, "note": "<short reason>"},
    {"name": "Headline Accuracy", "score": <0-10>, "note": "<short reason>"}
  ],
  "red_flags": ["<issue>", "..."],
  "positive_indicators": ["<indicator>", "..."]
}
Score meaning for signals: 0 = terrible signal (heavy manipulation), 10 = excellent signal (clean, neutral, well sourced).`;

function send(controller: ReadableStreamDefaultController, payload: unknown) {
  controller.enqueue(new TextEncoder().encode(`${JSON.stringify(payload)}\n`));
}

function getDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function normalizeForClaimMatch(value: string) {
  return value
    .toLowerCase()
    .replace(/(?:'|\u2019)s\b/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractDeathSubject(claim: string) {
  return claim
    .trim()
    .match(/^(.+?)\s+(?:has\s+)?(?:died|dead|passed away|is dead)\b/i)?.[1]
    ?.trim();
}

function deathSubjectAliases(subject: string) {
  const normalized = normalizeForClaimMatch(subject);
  const words = normalized.split(" ").filter((word) => word.length > 2);
  const aliases = new Set<string>();

  if (normalized) aliases.add(normalized);
  if (words.length >= 2) aliases.add(words[words.length - 1]);

  return [...aliases].filter(Boolean);
}

function isThirdPartyDeathContext(text: string, aliases: string[]) {
  const thirdPartyPatterns = [
    /\b(condoles?|mourns?|mourned|grieves?|grieved|pays? tribute|paid tribute|express(?:es|ed) (?:grief|condolences|sorrow)|saddened by)\b/,
    /\bon .* death anniversary\b/
  ];

  return aliases.some((alias) => {
    const escaped = escapeRegex(alias);
    return thirdPartyPatterns.some((pattern) =>
      new RegExp(`\\b${escaped}\\b.{0,80}${pattern.source}|${pattern.source}.{0,80}\\b${escaped}\\b`, "i").test(text)
    );
  });
}

function supportsDeathClaim(source: SearchResult, subject: string) {
  const title = normalizeForClaimMatch(source.title);
  const snippet = normalizeForClaimMatch(source.snippet || "");
  const haystack = `${title} ${snippet}`.trim();
  const aliases = deathSubjectAliases(subject);

  if (!haystack || isThirdPartyDeathContext(haystack, aliases)) return false;

  return aliases.some((alias) => {
    const escaped = escapeRegex(alias);
    const subjectThenDeath = new RegExp(
      `\\b${escaped}\\b.{0,60}\\b(?:dies|died|dead|has died|passes away|passed away)\\b`,
      "i"
    );
    const deathThenSubject = new RegExp(`\\b(?:death|obituary)\\b.{0,60}\\b${escaped}\\b`, "i");
    return subjectThenDeath.test(haystack) || deathThenSubject.test(haystack);
  });
}

function buildSearchQueries(seed: string) {
  const clean = seed.replace(/\s+/g, " ").trim().slice(0, 220);
  const queries = [clean];

  const deathSubject = extractDeathSubject(clean);
  if (deathSubject) {
    queries.push(`${deathSubject} death news`);
    queries.push(`${deathSubject} alive or dead latest news`);
  } else {
    queries.push(`fact check ${clean}`);
    queries.push(`${clean} true or false`);
  }

  return [...new Set(queries.map((query) => query.trim()).filter(Boolean))].slice(0, 3);
}

async function fetchSubmittedUrl(zai: ZAI, url: string): Promise<FetchedSource> {
  try {
    const result = (await zai.functions.invoke("page_reader", { url })) as {
      code: number;
      data?: { title?: string; url?: string; html?: string };
    };

    const data = result?.data;
    if (!data) {
      return {
        title: getDomain(url),
        url,
        domain: getDomain(url),
        ok: false,
        error: "Reader returned no content"
      };
    }

    return {
      title: (data.title || getDomain(url)).slice(0, 180),
      url: data.url || url,
      domain: getDomain(data.url || url),
      ok: true,
      status: result.code
    };
  } catch (error) {
    return {
      title: getDomain(url),
      url,
      domain: getDomain(url),
      ok: false,
      error: error instanceof Error ? error.message : "Fetch failed"
    };
  }
}

function extractJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Model did not return valid JSON.");
  }
}

function normalizeVerdict(value: unknown, evidence: SearchEvidence[], claim: string): VerdictResult {
  const input = (value || {}) as Partial<VerdictResult>;
  const allowedVerdicts = ["CREDIBLE", "SUSPICIOUS", "LIKELY FAKE"] as const;
  const rawVerdict = String(input.verdict || "").toUpperCase().replace(/_/g, " ").trim();
  const mappedVerdict =
    rawVerdict === "CONFIRMED" || rawVerdict === "LIKELY TRUE"
      ? "CREDIBLE"
      : rawVerdict === "UNVERIFIED" || rawVerdict === "PARTIALLY TRUE"
        ? "SUSPICIOUS"
        : rawVerdict === "LIKELY FALSE" || rawVerdict === "DEBUNKED" || rawVerdict === "FALSE"
          ? "LIKELY FAKE"
          : rawVerdict;
  const verdict = allowedVerdicts.includes(mappedVerdict as VerdictResult["verdict"])
    ? (mappedVerdict as VerdictResult["verdict"])
    : "SUSPICIOUS";

  const fallbackSources = evidence
    .flatMap((item) => item.results)
    .slice(0, 6)
    .map((source) => ({ title: source.title, url: source.url, supports: false }));
  const modelSources =
    Array.isArray(input.sources) && input.sources.length
      ? input.sources.filter((source) => source?.title && source?.url)
      : [];
  const sources = (modelSources.length ? modelSources : fallbackSources).slice(0, 8);

  const hasSearchEvidence = evidence.some((item) => item.results.length > 0);
  const hasDirectSupport = sources.some((source) => source.supports === true);
  const deathSubject = extractDeathSubject(claim);

  let confidence = Number.isFinite(Number(input.confidence))
    ? Math.max(0, Math.min(100, Math.round(Number(input.confidence))))
    : 50;

  let finalVerdict = verdict;
  if (finalVerdict === "CREDIBLE" && !hasDirectSupport) {
    finalVerdict = "SUSPICIOUS";
    confidence = Math.min(confidence, 55);
  }
  if (deathSubject && finalVerdict === "CREDIBLE") {
    const hasHighTrustDeathSupport = evidence
      .flatMap((item) => item.results)
      .some((source) => supportsDeathClaim(source, deathSubject));
    if (!hasHighTrustDeathSupport && !hasDirectSupport) {
      finalVerdict = "SUSPICIOUS";
      confidence = Math.min(confidence, 60);
    }
  }
  if (!hasSearchEvidence) {
    confidence = Math.min(confidence, 40);
  }

  const requiredSignalNames = [
    "Emotional Language",
    "Source Quality",
    "Logical Consistency",
    "Factual Accuracy",
    "Bias Indicators",
    "Headline Accuracy"
  ];

  const sourceSignals = Array.isArray(input.signals) ? input.signals : [];
  const signals = requiredSignalNames.map((name) => {
    const existing = sourceSignals.find((signal) => signal?.name === name);
    const score = Number(existing?.score);
    return {
      name,
      score: Number.isFinite(score) ? Math.max(0, Math.min(10, score)) : 5,
      note: existing?.note || "No detailed note was provided for this signal."
    };
  });

  return {
    verdict: finalVerdict,
    confidence,
    summary: input.summary || "The audit completed but the model returned an incomplete summary. Review the listed sources directly.",
    sources,
    signals,
    red_flags: Array.isArray(input.red_flags) && input.red_flags.length ? input.red_flags.slice(0, 6) : ["No direct supporting source was provided for the core claim."],
    positive_indicators: Array.isArray(input.positive_indicators) ? input.positive_indicators.slice(0, 6) : []
  };
}

function buildCredibilityOverview(result: VerdictResult, claim: string): CredibilityOverview {
  const deathSubject = extractDeathSubject(claim);
  const supportingSources = result.sources.filter((source) => source.supports);
  const nonSupportingSources = result.sources.filter((source) => !source.supports);
  const firstRedFlag = result.red_flags[0];
  const firstPositive = result.positive_indicators[0];

  if (deathSubject && result.verdict !== "CREDIBLE") {
    return {
      headline: result.verdict === "LIKELY FAKE" ? "Death claim likely false" : "Death claim unverified",
      short_answer:
        result.verdict === "LIKELY FAKE"
          ? `No reliable source directly reports that ${deathSubject} died.`
          : `The available sources do not confirm that ${deathSubject} died.`,
      confidence_reason:
        "Death reports require direct confirmation from a high-trust source, not tangential mentions or condolence headlines.",
      key_points: [
        supportingSources.length
          ? `${supportingSources.length} source${supportingSources.length === 1 ? "" : "s"} marked as directly supportive.`
          : "No high-trust source directly confirms the death claim.",
        firstRedFlag || "Tangential death-related results are not treated as confirmation.",
        "Manual review is recommended before treating death news as confirmed."
      ],
      caveat: "This overview is based on the sources collected during this audit."
    };
  }

  if (result.verdict === "CREDIBLE") {
    return {
      headline: "Claim appears credible",
      short_answer: "Yes, the available sources directly support the main claim.",
      confidence_reason:
        supportingSources.length > 1
          ? "Multiple cited sources are marked as supporting the claim."
          : "At least one cited source is marked as supporting the claim.",
      key_points: [
        firstPositive || "The core claim is supported by the cited evidence.",
        `${supportingSources.length || 1} supporting source${supportingSources.length === 1 ? "" : "s"} found.`,
        "Review the source links for the full context."
      ],
      caveat: "Credibility can change if newer or stronger sources appear."
    };
  }

  if (result.verdict === "LIKELY FAKE") {
    return {
      headline: "Claim likely false",
      short_answer: "No, the available evidence does not support the claim.",
      confidence_reason: firstRedFlag || "The audit found missing, tangential, or contradictory support for the main claim.",
      key_points: [
        supportingSources.length
          ? "Some evidence was marked supportive, but stronger checks lowered the verdict."
          : "No direct supporting source was accepted for the core claim.",
        nonSupportingSources.length
          ? `${nonSupportingSources.length} source${nonSupportingSources.length === 1 ? "" : "s"} did not support the claim.`
          : "Search evidence was not strong enough to verify the claim.",
        "Treat viral or sensational wording with caution unless reliable sources confirm it."
      ],
      caveat: "This is not a permanent judgment; it reflects the sources available during this run."
    };
  }

  return {
    headline: "Claim needs caution",
    short_answer: "This claim is not fully verified by the available evidence.",
    confidence_reason:
      firstRedFlag || "The audit did not find enough direct corroboration for a confident true or false verdict.",
    key_points: [
      supportingSources.length
        ? `${supportingSources.length} source${supportingSources.length === 1 ? "" : "s"} may support part of the claim.`
        : "No clear direct support was found for the core claim.",
      firstPositive || "Some search results may be useful for manual review.",
      "Hold the claim as unverified until stronger evidence is available."
    ],
    caveat: "This overview summarizes automated search and source analysis."
  };
}

async function streamAnalysis(controller: ReadableStreamDefaultController, body: AnalyzeRequest) {
  const zai = await ZAI.create();

  const text = body.text?.trim() || "";
  const url = body.url?.trim() || "";

  let claim = text;
  let searchSeed = text;

  if (url) {
    send(controller, { type: "status", label: "Fetching submitted URL...", query: url });
    const submittedSource = await fetchSubmittedUrl(zai, url);
    send(controller, {
      type: "fetched_source",
      source: {
        title: submittedSource.title,
        url: submittedSource.url,
        domain: submittedSource.domain,
        ok: submittedSource.ok,
        status: submittedSource.status,
        error: submittedSource.error
      }
    });

    const parts: string[] = [];
    if (text) parts.push(text);
    if (submittedSource.ok) {
      parts.push(`Submitted URL: ${submittedSource.url}\nTitle: ${submittedSource.title}`);
      claim = parts.join("\n\n").trim() || submittedSource.title;
      searchSeed = text || `${submittedSource.title}`.slice(0, 200);
    }
  }

  if (!claim && !url) {
    send(controller, { type: "error", message: "Provide text or a URL to analyze." });
    return;
  }
  if (!claim) claim = url;
  if (!searchSeed) searchSeed = url;

  send(controller, { type: "status", label: "Let me search for current information about this." });

  const searchEvidence: SearchEvidence[] = [];
  const queries = buildSearchQueries(searchSeed || claim);

  for (const query of queries) {
    send(controller, { type: "status", label: "Searching the web...", query });
    let results: SearchResult[] = [];
    try {
      const raw = (await zai.functions.invoke("web_search", {
        query,
        num: 8,
        recency_days: 90
      })) as Array<{ url: string; name: string; snippet: string; host_name: string }>;

      results = (raw || [])
        .filter((item) => item?.url && item?.name)
        .map((item) => ({
          title: String(item.name).slice(0, 180),
          url: item.url,
          snippet: String(item.snippet || "").slice(0, 300)
        }))
        .filter((item, index, all) => all.findIndex((other) => other.url === item.url) === index)
        .slice(0, 6);
    } catch (error) {
      console.warn("web_search failed:", error instanceof Error ? error.message : error);
    }

    searchEvidence.push({ query, results });
    send(controller, { type: "search_results", query, results });
  }

  send(controller, { type: "status", label: "Writing verdict JSON..." });

  const evidenceBlock = searchEvidence
    .map(
      (group) =>
        `QUERY: ${group.query}\n${group.results
          .map((result, index) => `[${index + 1}] ${result.title}\nURL: ${result.url}\nSNIPPET: ${result.snippet}`)
          .join("\n") || "(no results)"}`
    )
    .join("\n\n");

  const userPrompt = `CLAIM UNDER AUDIT:\n"""${claim.slice(0, 4000)}"""\n\nSEARCH EVIDENCE (current web results):\n${evidenceBlock.slice(0, 12000)}\n\nProduce the JSON verdict now.`;

  let result: VerdictResult;
  try {
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt }
      ],
      thinking: { type: "disabled" }
    });

    const rawText =
      completion?.choices?.[0]?.message?.content ??
      completion?.choices?.[0]?.message?.reasoning_content ??
      "";

    result = normalizeVerdict(extractJson(String(rawText)), searchEvidence, claim);
  } catch (error) {
    console.warn("Verdict synthesis failed:", error instanceof Error ? error.message : error);

    const sources = searchEvidence
      .flatMap((item) => item.results)
      .slice(0, 6)
      .map((source) => ({ title: source.title, url: source.url, supports: false }));

    result = {
      verdict: "SUSPICIOUS",
      confidence: sources.length ? 50 : 30,
      summary: sources.length
        ? "Automated verdict synthesis failed, but the audit collected search results you can inspect manually before trusting or sharing this claim."
        : "The audit could not find usable search results or produce a structured verdict. Try a more specific claim or add an article URL.",
      signals: ["Emotional Language", "Source Quality", "Logical Consistency", "Factual Accuracy", "Bias Indicators", "Headline Accuracy"].map(
        (name) => ({ name, score: 5, note: "Automated synthesis failed; manual review needed." })
      ),
      sources,
      red_flags: ["The model did not return a valid verdict JSON."],
      positive_indicators: sources.length ? ["Search results were collected for manual verification."] : []
    };
  }

  result = { ...result, overview: result.overview || buildCredibilityOverview(result, claim) };

  send(controller, { type: "result", result, searchQueries: queries });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as AnalyzeRequest;

  const stream = new ReadableStream({
    async start(controller) {
      try {
        await streamAnalysis(controller, body);
      } catch (error) {
        send(controller, {
          type: "error",
          message: error instanceof Error ? error.message : "Analysis failed."
        });
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-cache, no-transform"
    }
  });
}
