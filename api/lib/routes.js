export async function loadApiRoutes() {
  const [
    fetchChatModule,
    fetchGeminiModule,
    openaiRefractModule,
    openaiSearchNotesModule,
    openaiClusterModule,
    notionOauthStartModule,
    notionOauthCallbackModule,
    notionStatusModule,
    notionDestinationsModule,
    notionExportModule,
    notionDisconnectModule,
    devUnlockModule,
  ] = await Promise.all([
    import('../../server/fetchChat.js'),
    import('../../server/geminiFetch.js'),
    import('../../server/openaiRefract.js'),
    import('../../server/openaiSearchNotes.js'),
    import('../../server/openaiCluster.js'),
    import('../../server/notion/oauth/start.js'),
    import('../../server/notion/oauth/callback.js'),
    import('../../server/notion/status.js'),
    import('../../server/notion/destinations.js'),
    import('../../server/notion/export.js'),
    import('../../server/notion/disconnect.js'),
    import('../../server/devUnlock.js'),
  ])

  return {
    '/api/dev-unlock': devUnlockModule.default,
    '/api/fetchChat': fetchChatModule.default,
    '/api/fetchGemini': fetchGeminiModule.default,
    '/api/openai/refract': openaiRefractModule.default,
    '/api/openai/searchNotes': openaiSearchNotesModule.default,
    '/api/openai/cluster': openaiClusterModule.default,
    '/api/notion/oauth/start': notionOauthStartModule.default,
    '/api/notion/oauth/callback': notionOauthCallbackModule.default,
    '/api/notion/status': notionStatusModule.default,
    '/api/notion/destinations': notionDestinationsModule.default,
    '/api/notion/export': notionExportModule.default,
    '/api/notion/disconnect': notionDisconnectModule.default,
  }
}
