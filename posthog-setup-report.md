<wizard-report>
# PostHog post-wizard report

The wizard has completed a deep integration of PostHog analytics into the Prism server-side API. A shared PostHog client module was created, and `posthog.capture()` calls were added across 10 server route files covering the full user journey — from importing an AI conversation URL, refracting it into notes, searching and clustering, through to exporting to Notion or Google Docs. User identification is performed via Supabase `user.id` on authenticated routes, and guest sessions are tracked via their fingerprint hash. `captureException` was added to key error paths. All events use per-request PostHog clients with `flushAt: 1` and `flushInterval: 0` (required for Vercel serverless), flushed with `await posthog.shutdown()` after each capture.

| Event name | Description | File |
|---|---|---|
| `transcript_imported` | A user successfully fetched an AI chat conversation from a share URL (ChatGPT, Claude, Gemini, etc.). | `server/fetchChat.js` |
| `transcript_refracting_completed` | A transcript was successfully processed by OpenAI and converted into structured notes. | `server/openaiRefract.js` |
| `notes_searched` | A semantic search was performed across the user's notes. | `server/openaiSearchNotes.js` |
| `notes_clustered` | Notes were grouped into semantic clusters using OpenAI. | `server/openaiCluster.js` |
| `notion_connected` | A user successfully completed the Notion OAuth flow and connected their workspace. | `server/notion/oauth/callback.js` |
| `notes_exported_to_notion` | Notes were successfully exported to the user's connected Notion workspace. | `server/notion/export.js` |
| `notion_disconnected` | A user disconnected their Notion integration. | `server/notion/disconnect.js` |
| `google_docs_connected` | A user successfully completed the Google Docs OAuth flow and connected their account. | `server/google-docs/oauth/callback.js` |
| `notes_exported_to_google_docs` | Notes were successfully exported to Google Docs. | `server/google-docs/export.js` |
| `google_docs_disconnected` | A user disconnected their Google Docs integration. | `server/google-docs/disconnect.js` |

## Next steps

We've built some insights and a dashboard for you to keep an eye on user behavior, based on the events we just instrumented:

- **Dashboard**: [Analytics basics (wizard)](https://us.posthog.com/project/498830/dashboard/1801771)
- [Transcript imports over time](https://us.posthog.com/project/498830/insights/kAFXmT60) — daily import volume broken down by platform
- [Import to refract conversion funnel](https://us.posthog.com/project/498830/insights/75jjks4E) — what share of imports lead to a completed refract
- [Exports over time](https://us.posthog.com/project/498830/insights/DnPEdpGd) — Notion and Google Docs export volume
- [Feature usage over time](https://us.posthog.com/project/498830/insights/NR7lIFFH) — weekly search, cluster, and refract activity
- [Integration connections and disconnections](https://us.posthog.com/project/498830/insights/L6wKps9z) — integration adoption and churn signals

## Verify before merging

- [ ] Run a full production build (the wizard only verified the files it touched) and fix any lint or type errors introduced by the generated code.
- [ ] Run the test suite — call sites that were rewritten or instrumented may need updated mocks or fixtures.
- [ ] Add `POSTHOG_API_KEY` and `POSTHOG_HOST` to `.env.example` and any bootstrap scripts so collaborators know what to set.
- [ ] Confirm the returning-visitor path also calls `identify` — the current integration identifies on export and disconnect actions, but returning authenticated sessions that only use import/refract/search will not be identified unless the frontend also calls `identify` and passes `X-PostHog-Distinct-ID` in API request headers.

### Agent skill

We've left an agent skill folder in your project. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.

</wizard-report>
