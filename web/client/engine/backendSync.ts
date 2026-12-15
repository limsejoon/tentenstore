export interface BackendRunSummary {
  runId: string;
  total: number;
  survived: number;
  replay: boolean;
  gemini: { mode: "live" | "fallback" | "offline"; model: string } | null;
}

export function summarizeBackendRun(data: unknown): BackendRunSummary {
  // Compact responses carry gemini inside run; full envelopes carry it at the top level.
  const envelopeGemini = (data as { gemini?: { mode?: string; model?: string } })?.gemini;
  const run = (data as { run?: {
    runId?: string;
    results?: Array<{ constraintsOk: boolean; deathMonth: number | null; survivedMonths: number }>;
    status?: { replay?: boolean };
    gemini?: { mode?: string; model?: string };
  } })?.run;
  if (!run?.runId || !Array.isArray(run.results) || run.results.length === 0) {
    throw new Error("Backend response has no measured scenario results");
  }
  return {
    runId: run.runId,
    total: run.results.length,
    survived: run.results.filter((r) =>
      r.constraintsOk && r.deathMonth === null && r.survivedMonths >= 36
    ).length,
    replay: run.status?.replay === true,
    gemini: normalizeGemini(run.gemini ?? envelopeGemini),
  };
}

function normalizeGemini(
  g: { mode?: string; model?: string } | undefined
): BackendRunSummary["gemini"] {
  return g?.mode === "live" || g?.mode === "fallback" || g?.mode === "offline"
    ? { mode: g.mode, model: g.model ?? "" }
    : null;
}

export interface SurvivalFigure {
  survived: number;
  total: number;
  source: "computed" | "assumed";
}

/**
 * The 36-month engine models the cafe (coffee) category only. Use its measured count
 * for cafe once it has loaded; every other case keeps the category's
 * illustrative figure, tagged [assumed].
 */
export function resolveSurvival(
  category: { id: string; survivedCount: number; scenarioTotal: number },
  engine: BackendRunSummary | null
): SurvivalFigure {
  if (engine && category.id === "coffee" && engine.total > 0) {
    return { survived: engine.survived, total: engine.total, source: "computed" };
  }
  return {
    survived: category.survivedCount,
    total: category.scenarioTotal,
    source: "assumed",
  };
}
