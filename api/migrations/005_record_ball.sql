-- 005_record_ball: one delivery is stored in ONE database round trip, and only by the process that holds
-- the match. The database can be on another continent, where every extra statement costs ~170 ms.

-- Which process drives the match, and until when. Renewed by every ball it stores.
alter table matches
  add column sim_owner text,
  add column sim_lease_until timestamptz;

-- Scores one finished over, and voids what will never be bowled if the innings ended. Re-running it changes
-- nothing (only open rows are touched). The bucket rules come from the caller (buckets.ts), so they live in one place.
create function settle_over(
  p_match text, p_innings int, p_over int, p_innings_ended boolean, p_scoring jsonb,
  out o_actual_runs int, out o_scored int
) language plpgsql as $$
begin
  select coalesce(sum(runs_bat + extras), 0)::int into o_actual_runs
    from balls where match_id = p_match and innings = p_innings and over_no = p_over;

  update predictions p
     set actual_runs = o_actual_runs,
         points = case
                    when p.bucket = s.bucket then (p_scoring->>'exact')::smallint
                    when s.adjacent ? p.bucket then (p_scoring->>'adjacent')::smallint
                    else 0
                  end,
         status = 'scored', scored_at = now()
    from (select r.bucket, r.adjacent
            from jsonb_to_recordset(p_scoring->'buckets') as r(bucket text, max_runs int, adjacent jsonb)
           where o_actual_runs <= r.max_runs
           order by r.max_runs
           limit 1) s
   where p.match_id = p_match and p.innings = p_innings and p.over_no = p_over and p.status = 'open';
  get diagnostics o_scored = row_count;

  if p_innings_ended then
    update predictions set status = 'void'
     where match_id = p_match and innings = p_innings and over_no > p_over and status = 'open';
  end if;
end
$$;

-- Everything one delivery changes, atomically. Raises KB001 when this process does not hold the match or
-- its state is behind (expected_seq), and KB404 for an unknown match. Returns { ball, settled }.
create function record_ball(p jsonb) returns jsonb language plpgsql as $$
declare
  v_match  text    := p->>'match_id';
  v_owner  text    := p->>'owner';
  v_seq    bigint  := (p->>'expected_seq')::bigint + 1;
  v_over   int     := (p->'delivery'->>'over_no')::int;
  v_innings int    := (p->'delivery'->>'innings')::int;
  v_ended  boolean := (p->>'innings_ended')::boolean;
  v_settled jsonb;
  v_ball   jsonb;
begin
  -- Takes the row lock first, so predictions (FOR SHARE on this row) are ordered against this ball
  update matches
     set last_seq = v_seq, current_innings = v_innings, current_over = v_over, sim_state = p->'state',
         team_a = p->>'team_a', team_b = p->>'team_b', status = 'live', sim_owner = v_owner,
         sim_lease_until = now() + make_interval(secs => (p->>'lease_ms')::int / 1000.0)
   where id = v_match and last_seq = v_seq - 1
     and (sim_owner is null or sim_owner = v_owner or sim_lease_until < now());
  if not found then
    if exists (select 1 from matches where id = v_match) then
      raise exception 'another process drives match %', v_match using errcode = 'KB001';
    end if;
    raise exception 'no such match' using errcode = 'KB404';
  end if;

  insert into innings (match_id, number, batting_team, bowling_team, target)
  values (v_match, v_innings, p->'innings'->>'batting_team', p->'innings'->>'bowling_team', (p->'innings'->>'target')::int)
  on conflict (match_id, number) do nothing;

  insert into balls (match_id, seq, innings, over_no, ball_in_over, legal, runs_bat, extras, extra_type,
                     wicket, dismissal, batter, non_striker, bowler)
  select v_match, v_seq, d.innings, d.over_no, d.ball_in_over, d.legal, d.runs_bat, d.extras, d.extra_type,
         d.wicket, d.dismissal, d.batter, d.non_striker, d.bowler
    from jsonb_to_record(p->'delivery') as d(
      innings int, over_no int, ball_in_over int, legal boolean, runs_bat smallint, extras smallint,
      extra_type text, wicket boolean, dismissal text, batter text, non_striker text, bowler text);

  if v_ended then
    update innings set status = 'completed', ended_at = now(), result = p->>'result'
     where match_id = v_match and number = v_innings;
  end if;
  if (p->>'complete_match')::boolean then
    update matches set status = 'completed' where id = v_match;
  end if;

  if (p->>'settle')::boolean then
    select jsonb_build_object('actualRuns', s.o_actual_runs, 'scored', s.o_scored) into v_settled
      from settle_over(v_match, v_innings, v_over, v_ended, p->'scoring') s;
  end if;

  -- The stored ball with the score right after it, shaped like the rows of ballsSince()
  select to_jsonb(t) into v_ball from (
    select b.match_id, b.seq, b.innings, b.over_no, b.ball_in_over, b.legal, b.runs_bat, b.extras, b.extra_type,
           b.wicket, b.dismissal, b.batter, b.non_striker, b.bowler, b.commentary, b.commentary_source, b.created_at,
           i.target, m.overs_per_innings, s.runs, s.wickets, s.legal_balls
      from balls b
      join innings i on i.match_id = b.match_id and i.number = b.innings
      join matches m on m.id = b.match_id
      cross join lateral (
        select sum(x.runs_bat + x.extras)::int as runs,
               (count(*) filter (where x.wicket))::int as wickets,
               (count(*) filter (where x.legal))::int as legal_balls
          from balls x where x.match_id = b.match_id and x.innings = b.innings and x.seq <= b.seq
      ) s
     where b.match_id = v_match and b.seq = v_seq
  ) t;

  return jsonb_build_object('ball', v_ball, 'settled', v_settled);
end
$$;
