-- 006_place_prediction: one prediction is checked and stored in ONE database round trip, like record_ball.
-- The match row used to stay locked for about four round trips per fan (~170 ms each in production), so a crowd
-- predicting together held back the next ball, which needs that row. Now the lock lasts only while this runs.

-- outcome: placed | exists | locked | bad_over | bad_innings | match_completed | match_not_found
create function place_prediction(p_user uuid, p_match text, p_innings int, p_over int, p_bucket text)
returns jsonb language plpgsql as $$
declare
  v_match record;
  v_row   record;
begin
  -- Storing a ball updates this row, so Postgres orders the two: either this commits before the ball starts, or
  -- it waits here, and the statements below (each with a fresh snapshot) see that ball.
  select status, current_innings, overs_per_innings into v_match from matches where id = p_match for share;
  if not found then return jsonb_build_object('outcome', 'match_not_found'); end if;
  if v_match.status = 'completed' then return jsonb_build_object('outcome', 'match_completed'); end if;
  if p_over >= v_match.overs_per_innings then
    return jsonb_build_object('outcome', 'bad_over', 'last_over', v_match.overs_per_innings - 1);
  end if;
  -- Only the innings being played and the next one are open
  if p_innings > v_match.current_innings + 1 then return jsonb_build_object('outcome', 'bad_innings'); end if;
  if p_innings < v_match.current_innings
     or exists (select 1 from innings where match_id = p_match and number = p_innings and status = 'completed')
     or exists (select 1 from balls where match_id = p_match and innings = p_innings and over_no = p_over) then
    return jsonb_build_object('outcome', 'locked');
  end if;

  insert into predictions (user_id, match_id, innings, over_no, bucket)
  values (p_user, p_match, p_innings, p_over, p_bucket)
  on conflict on constraint predictions_one_per_over do nothing
  returning id, match_id, innings, over_no, bucket, actual_runs, points, status, created_at into v_row;
  if not found then return jsonb_build_object('outcome', 'exists'); end if;
  return jsonb_build_object('outcome', 'placed', 'prediction', to_jsonb(v_row));
end
$$;
