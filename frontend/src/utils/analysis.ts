// Rótulos em português da análise de requisitos.
import type { AnalysisState, Classification, Decision, Priority } from '../types/analysis'

export const CLASSIFICATION: Record<Classification, { rotulo: string; tom: 'verde' | 'azul' | 'ambar' | 'neutro'; explicacao: string }> = {
  CONFIRMED: { rotulo: 'Confirmado', tom: 'verde', explicacao: 'Dito explicitamente pelo cliente (ou registrado pelo administrador).' },
  INFERRED: { rotulo: 'Inferido', tom: 'azul', explicacao: 'Interpretação das respostas, ainda não confirmada.' },
  SUGGESTED: { rotulo: 'Sugestão da IA', tom: 'ambar', explicacao: 'Recomendação da IA; o cliente não pediu.' },
  PENDING: { rotulo: 'Pendente', tom: 'neutro', explicacao: 'Depende de esclarecimento.' },
}

export const PRIORITY: Record<Priority, string> = { HIGH: 'Prioridade alta', MEDIUM: 'Prioridade média', LOW: 'Prioridade baixa' }

export const DECISION: Record<Decision, string> = { PENDING: 'Não revisado', APPROVED: 'Aprovado', REJECTED: 'Rejeitado' }

export const ANALYSIS_STATE: Record<AnalysisState, { rotulo: string; tom: 'neutro' | 'azul' | 'verde' | 'vermelho' | 'ambar' }> = {
  NOT_ANALYZED: { rotulo: 'Aguardando análise', tom: 'ambar' },
  PROCESSING: { rotulo: 'Análise em andamento', tom: 'azul' },
  COMPLETED: { rotulo: 'Análise concluída · revisar', tom: 'azul' },
  FAILED: { rotulo: 'Análise com falha', tom: 'vermelho' },
  REVIEWED: { rotulo: 'Análise revisada', tom: 'verde' },
}

export const LABELS: Record<string, string> = {
  SECURITY: 'Segurança', PRIVACY: 'Privacidade', PERFORMANCE: 'Desempenho', AVAILABILITY: 'Disponibilidade', USABILITY: 'Usabilidade',
  RESPONSIVENESS: 'Responsividade', SCALABILITY: 'Escalabilidade', BACKUP: 'Backup', AUDIT: 'Auditoria', OTHER: 'Outros',
  OPERATION_CONDITION: 'Condição de operação', RESTRICTION: 'Restrição', APPROVAL: 'Aprovação', SCHEDULING: 'Agendamento', FINANCIAL: 'Financeira',
  INVENTORY: 'Estoque', PERMISSION: 'Permissão',
  EXISTING_SYSTEM: 'Sistema que já usam', DESIRED_INTEGRATION: 'Integração desejada', THIRD_PARTY_DEPENDENCY: 'Dependência de terceiros',
  CONTRADICTION: 'Contradição', EXTERNAL_DEPENDENCY: 'Dependência externa', TECHNICAL_INVESTIGATION: 'Investigação técnica', SCOPE: 'Escopo',
  TIMELINE_OR_COMPLEXITY: 'Prazo ou complexidade',
}

/** Campos editáveis por grupo (iguais aos do backend), com rótulo. */
export const EDITABLE: Record<string, { campo: string; rotulo: string; longo?: boolean }[]> = {
  functionalRequirements: [{ campo: 'name', rotulo: 'Nome' }, { campo: 'description', rotulo: 'Descrição', longo: true }, { campo: 'rationale', rotulo: 'Justificativa', longo: true }],
  nonFunctionalRequirements: [{ campo: 'name', rotulo: 'Nome' }, { campo: 'description', rotulo: 'Descrição', longo: true }, { campo: 'rationale', rotulo: 'Justificativa', longo: true }],
  businessRules: [{ campo: 'description', rotulo: 'Descrição', longo: true }],
  integrations: [{ campo: 'name', rotulo: 'Nome' }, { campo: 'purpose', rotulo: 'Finalidade', longo: true }],
  modules: [{ campo: 'name', rotulo: 'Nome' }, { campo: 'objective', rotulo: 'Objetivo', longo: true }, { campo: 'rationale', rotulo: 'Justificativa', longo: true }],
  risks: [{ campo: 'description', rotulo: 'Descrição', longo: true }, { campo: 'impact', rotulo: 'Impacto', longo: true }],
  pendingItems: [{ campo: 'question', rotulo: 'Pergunta', longo: true }, { campo: 'reason', rotulo: 'Motivo', longo: true }],
  followUpQuestions: [{ campo: 'question', rotulo: 'Pergunta', longo: true }, { campo: 'gap', rotulo: 'Lacuna', longo: true }],
}
export const WITH_PRIORITY = new Set(['functionalRequirements', 'modules', 'pendingItems'])

/** Intervalo de atualização enquanto a análise está em andamento (os testes podem reduzir). */
export const ANALYSIS_POLL = { ms: 3000 }
