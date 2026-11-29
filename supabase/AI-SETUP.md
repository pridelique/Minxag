# Turning on the AI (free, Groq)

minxag's AI features (the chat assistant, "Plan with AI" in Projects and "Most random task" in
Weekly review) use Groq's free tier. The key stays in Supabase; the web page never sees it, and
only signed-in users can use it.

## 1. Get a free Groq API key
1. Go to https://console.groq.com and sign in (a Google account is fine).
2. **API Keys** → **Create API Key**. No card is needed. The key starts with `gsk_`.
3. Copy it. Do not paste it into the app, a chat or a file in this project.

## 2. Put the key in Supabase
Supabase dashboard → **Edge Functions** → **Secrets** → add:

| Name | Value |
|---|---|
| `GROQ_API_KEY` | the key from step 1 (only the key) |

Optional:
- `GROQ_MODEL`: a model to try first. Without it, the function asks Groq which models your key can use and picks the best chat model, and moves on to the next one if a model is busy or retired.

The current model list is on console.groq.com → Models. Changing a secret needs no redeploy.
`GEMINI_API_KEY` is no longer used and can be deleted.

## 3. Deploy the Edge Function
Edge Functions → `minxag-ai` → **Code** → replace everything with
`supabase/functions/minxag-ai/index.ts` → **Deploy**. Keep "Verify JWT" on.

## 4. Database
- `supabase/schema-ai.sql` creates the Projects tables (already run).
- `supabase/drop-notes-search.sql` removes the "Ask my notes" index, which is no longer used.

## Limits of the free tier
A limited number of requests per minute and per day, plenty for one person. When it runs out
the app says so; try again a little later. Voice input uses the browser's own speech recognition
(Chrome, Edge, Safari; not Firefox).
