// Contrato da camada de IA: a análise de requisitos depende só desta interface, não de um provedor específico.
// Trocar de provedor = escrever outra implementação de AiProvider e escolhê-la em ai/index.ts (AI_PROVIDER).
import type { ZodType } from "zod";

export interface StructuredRequest {
  /** Instruções fixas (papel, regras, segurança). */
  system: string;
  /** Conteúdo a analisar (dados do briefing, tratados como não confiáveis). */
  user: string;
  /** Formato obrigatório da resposta; o provedor deve pedir saída estruturada neste formato. */
  schema: ZodType;
  timeoutMs: number;
}

export interface StructuredResponse {
  /** JSON devolvido pelo modelo, ainda NÃO validado (a validação é feita pelo serviço de análise). */
  output: unknown;
  /** Modelo que efetivamente respondeu. */
  model: string;
  usage: { inputTokens: number; outputTokens: number };
  stopReason: string | null;
  durationMs: number;
}

export interface AiProvider {
  readonly name: string;
  readonly model: string;
  generateStructured(req: StructuredRequest): Promise<StructuredResponse>;
}

export type AiErrorCode =
  /** passou do tempo limite */
  | "TIMEOUT"
  /** provedor fora do ar, sobrecarregado, limite de uso ou falha de conexão */
  | "UNAVAILABLE"
  /** resposta fora do formato, incompleta ou que não passou na validação */
  | "INVALID_RESPONSE"
  /** o modelo recusou responder */
  | "REFUSED"
  /** chave ausente ou inválida, modelo inexistente */
  | "CONFIGURATION";

const MENSAGENS: Record<AiErrorCode, string> = {
  TIMEOUT: "A análise demorou mais do que o limite configurado. Tente de novo.",
  UNAVAILABLE: "O serviço de IA está indisponível ou sobrecarregado no momento. Tente de novo em alguns minutos.",
  INVALID_RESPONSE: "A IA devolveu uma resposta fora do formato esperado. Tente de novo.",
  REFUSED: "A IA não concluiu a análise deste conteúdo.",
  CONFIGURATION: "A integração com a IA não está configurada corretamente (chave ou modelo).",
};

/** Erro padronizado da camada de IA. `message` é segura para mostrar ao administrador; `detail` é técnico. */
export class AiError extends Error {
  readonly code: AiErrorCode;
  readonly detail: string | undefined;
  constructor(code: AiErrorCode, detail?: string) {
    super(MENSAGENS[code]);
    this.name = "AiError";
    this.code = code;
    this.detail = detail;
  }
}
