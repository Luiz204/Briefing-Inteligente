// Implementação de AiProvider com a API da Anthropic (Claude), pelo SDK oficial.
// Saída estruturada (output_config.format) com o schema Zod da análise; streaming para respostas longas;
// fallback do servidor em caso de recusa ("default"); tempo limite próprio além do timeout do SDK.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AiError, type AiProvider, type StructuredRequest, type StructuredResponse } from "./provider.js";

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface AnthropicProviderOptions {
  apiKey: string | undefined;
  model: string;
  effort: Effort;
  maxTokens: number;
  /** Para testes: cliente com a mesma interface de `client.beta.messages.stream`. */
  client?: Pick<Anthropic, "beta">;
}

/** Converte erros do SDK em AiError (o detalhe técnico fica só no registro da execução). */
export function mapAnthropicError(e: unknown, abortedByTimeout: boolean): AiError {
  if (e instanceof AiError) return e;
  if (abortedByTimeout || e instanceof Anthropic.APIConnectionTimeoutError) return new AiError("TIMEOUT", e instanceof Error ? e.message : undefined);
  if (e instanceof Anthropic.APIUserAbortError) return new AiError("TIMEOUT", "requisição abortada");
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError) {
    return new AiError("CONFIGURATION", `${e.status} ${e.message}`);
  }
  if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) return new AiError("UNAVAILABLE", `${e.status} ${e.message}`);
  if (e instanceof Anthropic.APIConnectionError) return new AiError("UNAVAILABLE", e.message);
  if (e instanceof Anthropic.APIError) {
    return (e.status ?? 0) >= 500 ? new AiError("UNAVAILABLE", `${e.status} ${e.message}`) : new AiError("INVALID_RESPONSE", `${e.status} ${e.message}`);
  }
  return new AiError("UNAVAILABLE", e instanceof Error ? e.message : String(e));
}

export class AnthropicProvider implements AiProvider {
  readonly name = "anthropic";
  readonly model: string;

  constructor(private readonly opts: AnthropicProviderOptions) {
    this.model = opts.model;
  }

  async generateStructured(req: StructuredRequest): Promise<StructuredResponse> {
    if (!this.opts.client && !this.opts.apiKey) throw new AiError("CONFIGURATION", "ANTHROPIC_API_KEY não definida");
    const client = this.opts.client ?? new Anthropic({ apiKey: this.opts.apiKey, timeout: req.timeoutMs, maxRetries: 1 });
    const inicio = Date.now();
    const controle = new AbortController();
    let estourou = false;
    const timer = setTimeout(() => {
      estourou = true;
      controle.abort();
    }, req.timeoutMs);

    try {
      const stream = client.beta.messages.stream(
        {
          model: this.opts.model,
          max_tokens: this.opts.maxTokens,
          // Em caso de recusa, o próprio servidor tenta de novo com o modelo de fallback recomendado.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: req.system,
          messages: [{ role: "user", content: req.user }],
          output_config: {
            effort: this.opts.effort,
            // O helper remove do schema enviado as restrições que a API não aceita (a validação completa é nossa).
            format: { type: "json_schema", schema: zodOutputFormat(req.schema).schema },
          },
        },
        { signal: controle.signal, timeout: req.timeoutMs },
      );
      const msg = await stream.finalMessage();

      if (msg.stop_reason === "refusal") throw new AiError("REFUSED", `recusa: ${msg.stop_details?.category ?? "sem categoria"}`);
      if (msg.stop_reason === "max_tokens") throw new AiError("INVALID_RESPONSE", "resposta cortada pelo limite de tokens (AI_MAX_TOKENS)");
      const texto = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      let output: unknown;
      try {
        output = JSON.parse(texto);
      } catch {
        throw new AiError("INVALID_RESPONSE", "a resposta não é um JSON válido");
      }
      return {
        output,
        model: msg.model,
        usage: { inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens },
        stopReason: msg.stop_reason,
        durationMs: Date.now() - inicio,
      };
    } catch (e) {
      throw mapAnthropicError(e, estourou);
    } finally {
      clearTimeout(timer);
    }
  }
}
