# Turning on the AI (free)

minxag's AI features (the chat assistant, "Plan with AI" in Projects, "Most random task" in
Weekly review and "Ask my notes" in Search) use Google Gemini's free tier. The key stays in
Supabase; the web page never sees it.

## 1. Get a free Gemini API key
1. Go to https://aistudio.google.com and sign in with a Google account.
2. Click **Get API key** → **Create API key**. No card is needed.
3. Copy the key. Do not paste it into the app, a chat or a file in this project.

## 2. Put the key in Supabase
Supabase dashboard → **Edge Functions** → **Secrets** → add:

| Name | Value |
|---|---|
| `GEMINI_API_KEY` | the key from step 1 |

Optional: `GEMINI_MODEL` (default `gemini-2.5-flash`) and `GEMINI_EMBED_MODEL` (default `gemini-embedding-001`),
if Google renames its models later.

## 3. Create the Edge Function
Either way works:

- **In the dashboard:** Edge Functions → **Deploy a new function** → **Via Editor** → name it `minxag-ai`,
  replace the sample code with the contents of `supabase/functions/minxag-ai/index.ts`, then **Deploy**.
  Leave "Verify JWT" on.
- **With the Supabase CLI:** `npx supabase login`, `npx supabase link --project-ref <your project ref>`,
  then `npx supabase functions deploy minxag-ai`.

## 4. Create the new tables
Supabase → **SQL Editor** → paste all of `supabase/schema-ai.sql` → **Run**.
This adds the Projects tables and the notes index used by "Ask my notes" (pgvector).

## Limits of the free tier
- A limited number of requests per minute and per day; plenty for one person.
  When it runs out the app says so; try again a little later.
- On the free tier Google may use what is sent to improve its models, so avoid putting
  secrets in the chat.
- Voice input uses the browser's own speech recognition (Chrome, Edge, Safari; not Firefox).
