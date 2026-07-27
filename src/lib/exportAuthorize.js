import { buildPrismApiHeaders, createPrismApiError } from './apiHeaders.js'

export async function authorizeExportFromServer() {
  const headers = await buildPrismApiHeaders()
  const response = await fetch('/api/export/authorize', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({}),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw createPrismApiError(
      data.error || 'Export is not available on your plan.',
      {
        code: data.code,
        status: response.status,
        planUsage: data.planUsage ?? null,
        limitKey: data.limitKey ?? 'export',
      },
    )
  }

  return data
}
