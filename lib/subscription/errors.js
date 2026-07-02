export const PLAN_LIMIT_CODES = Object.freeze({
  IMPORTS: 'PLAN_IMPORT_LIMIT_EXCEEDED',
  CHARS: 'PLAN_CHAR_LIMIT_EXCEEDED',
  CLUSTERS: 'PLAN_CLUSTER_LIMIT_EXCEEDED',
  SEARCHES: 'PLAN_SEARCH_LIMIT_EXCEEDED',
  EXPORT: 'PLAN_EXPORT_NOT_AVAILABLE',
  HISTORY: 'PLAN_HISTORY_LIMIT_EXCEEDED',
})

export function createPlanLimitError(message, {
  code = 'PLAN_LIMIT_EXCEEDED',
  statusCode = 403,
  limitKey = null,
  planUsage = null,
} = {}) {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  error.limitKey = limitKey
  error.planUsage = planUsage
  return error
}
