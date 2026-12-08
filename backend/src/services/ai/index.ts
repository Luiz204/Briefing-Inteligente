// Escolhe o provedor de IA pela configuração (variáveis de ambiente validadas em config/env.ts).
import type { Env } from "../../config/env.js";
import { AnthropicProvider } from "./anthropic.provider.js";
import type { AiProvider } from "./provider.js";

export function createAiProvider(env: Pick<Env, "AI_PROVIDER" | "AI_MODEL" | "AI_EFFORT" | "AI_MAX_TOKENS"> & { ANTHROPIC_API_KEY?: string | undefined }): AiProvider {
  switch (env.AI_PROVIDER) {
    case "anthropic":
      return new AnthropicProvider({ apiKey: env.ANTHROPIC_API_KEY, model: env.AI_MODEL, effort: env.AI_EFFORT, maxTokens: env.AI_MAX_TOKENS });
  }
}

export { AiError, type AiErrorCode, type AiProvider } from "./provider.js";
