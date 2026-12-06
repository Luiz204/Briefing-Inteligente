import type { HealthStatus } from '../types/api'
import { apiRequest } from './api'

/** O backend responde 503 (com o mesmo corpo) quando o banco está fora. */
export function fetchHealth(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>('/health', { acceptStatuses: [503] })
}
