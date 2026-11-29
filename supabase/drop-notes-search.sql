-- minxag: remove "Ask my notes" (feature A02 was dropped). Run once in Supabase > SQL Editor.
-- Deletes the notes index and its search function; your notes themselves are in the notes table and stay.
drop function if exists public.match_note_chunks(extensions.vector, int);
drop table if exists public.note_chunks;
-- pgvector is not used by anything else in minxag
drop extension if exists vector;
