-- 007_sim_running: an admin has started this match and not stopped it, so a restarted server goes on with it.
-- Before, only the demo came back, and every other match stayed "live" without a ball (KB-20).
alter table matches add column sim_running boolean not null default false;
