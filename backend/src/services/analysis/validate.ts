// Validação do que a IA devolveu: formato (Zod) e coerência com o briefing.
// - fontes que não correspondem a perguntas respondidas são removidas;
// - informação CONFIRMED sem nenhuma fonte válida passa a INFERRED (não se confirma o que o cliente não disse);
// - identificadores fora do padrão ou repetidos são renumerados.
import { analysisResultSchema, type AnalysisResult, type Source } from "../../schemas/analysis.schema.js";
import { AiError } from "../ai/provider.js";

export interface ValidationWarning {
  item: string;
  issue: "INVALID_SOURCE_REMOVED" | "CONFIRMED_WITHOUT_SOURCE" | "ID_RENUMBERED";
  detail: string;
}

const PREFIXOS = {
  functionalRequirements: "RF",
  nonFunctionalRequirements: "RNF",
  businessRules: "RN",
  integrations: "INT",
  modules: "MOD",
  risks: "RISCO",
  pendingItems: "PEND",
  followUpQuestions: "PERG",
} as const;

export function validateAnalysisOutput(output: unknown, citable: ReadonlySet<string>): { result: AnalysisResult; warnings: ValidationWarning[] } {
  const r = analysisResultSchema.safeParse(output);
  if (!r.success) {
    const primeiros = r.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new AiError("INVALID_RESPONSE", `resposta fora do schema: ${primeiros}`);
  }
  const result = r.data;
  const warnings: ValidationWarning[] = [];

  const limparFontes = (rotulo: string, sources: Source[]) => {
    const validas = sources.filter((s) => citable.has(s.questionKey));
    for (const s of sources) {
      if (!citable.has(s.questionKey)) warnings.push({ item: rotulo, issue: "INVALID_SOURCE_REMOVED", detail: s.questionKey });
    }
    return validas;
  };
  const conferir = <T extends { classification: AnalysisResult["functionalRequirements"][number]["classification"]; sources: Source[] }>(rotulo: string, x: T) => {
    x.sources = limparFontes(rotulo, x.sources);
    if (x.classification === "CONFIRMED" && x.sources.length === 0) {
      x.classification = "INFERRED";
      warnings.push({ item: rotulo, issue: "CONFIRMED_WITHOUT_SOURCE", detail: "classificação alterada para INFERRED" });
    }
  };

  const s = result.executiveSummary;
  conferir("resumo.descricao", s.businessDescription);
  conferir("resumo.objetivo", s.mainObjective);
  conferir("resumo.resultado", s.expectedOutcome);
  s.mainProblems.forEach((x, i) => conferir(`resumo.problema.${i + 1}`, x));
  for (const [grupo, lista] of Object.entries(result.diagnosis)) lista.forEach((x, i) => conferir(`diagnostico.${grupo}.${i + 1}`, x));

  for (const [grupo, prefixo] of Object.entries(PREFIXOS) as [keyof typeof PREFIXOS, string][]) {
    const usados = new Set<string>();
    const lista = result[grupo] as { id: string; classification?: string; sources?: Source[] }[];
    lista.forEach((item, i) => {
      const valido = new RegExp(`^${prefixo}-\\d{1,4}$`).test(item.id) && !usados.has(item.id);
      if (!valido) {
        let n = i + 1;
        let novo = `${prefixo}-${String(n).padStart(3, "0")}`;
        while (usados.has(novo) || lista.some((o, j) => j > i && o.id === novo)) novo = `${prefixo}-${String(++n).padStart(3, "0")}`;
        warnings.push({ item: novo, issue: "ID_RENUMBERED", detail: `era "${item.id}"` });
        item.id = novo;
      }
      usados.add(item.id);
      if (item.sources && item.classification) conferir(item.id, item as Parameters<typeof conferir>[1]);
    });
  }
  return { result, warnings };
}
