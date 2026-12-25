-- 009_row_level_security: closes the tables to Supabase's own public API (KB-48).
-- That API serves every table of this schema to whoever has the project's public key. We never use it. With Row Level
-- Security and no policy it shows and changes nothing. The server owns the tables, so nothing changes for it.
--
-- One transaction per table, because the old server still bowls while this runs. Holding one table while waiting for the
-- next is a deadlock with it. If this stops halfway, it runs again from the top, which does no harm.
alter table users             enable row level security; commit; begin;
alter table matches           enable row level security; commit; begin;
alter table innings           enable row level security; commit; begin;
alter table balls             enable row level security; commit; begin;
alter table predictions       enable row level security; commit; begin;
alter table chat_messages     enable row level security; commit; begin;
alter table schema_migrations enable row level security;
