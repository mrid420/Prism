export async function loadApiRoutes() {
  const [
    fetchChatModule,
    fetchGeminiModule,
    notionOauthStartModule,
    notionOauthCallbackModule,
    notionStatusModule,
    notionDestinationsModule,
    notionExportModule,
  ] = await Promise.all([
    import('../../server/fetchChat.js'),
    import('../../server/geminiFetch.js'),
    import('../../server/notion/oauth/start.js'),
    import('../../server/notion/oauth/callback.js'),
    import('../../server/notion/status.js'),
    import('../../server/notion/destinations.js'),
    import('../../server/notion/export.js'),
  ])

  return {
    '/api/fetchChat': fetchChatModule.default,
    '/api/fetchGemini': fetchGeminiModule.default,
    '/api/notion/oauth/start': notionOauthStartModule.default,
    '/api/notion/oauth/callback': notionOauthCallbackModule.default,
    '/api/notion/status': notionStatusModule.default,
    '/api/notion/destinations': notionDestinationsModule.default,
    '/api/notion/export': notionExportModule.default,
  }
}
