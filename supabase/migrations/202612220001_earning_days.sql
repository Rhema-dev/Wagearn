create function public.earning_days_leaderboard(cid uuid)
returns table (
  user_id uuid, username text, display_name text, avatar_path text,
  earning_days int, current_streak int, best_streak int, day_rank int
)
language sql stable security definer set search_path='' as $$
  with round as (
    select c.id, c.rule_version, c.timezone, c.starts_at, c.ends_at,
      (least(now(), c.ends_at - interval '1 microsecond') at time zone c.timezone)::date as reference_day
    from public.competitions c
    where c.id = cid and private.member(c.id, auth.uid())
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.onboarding_completed and p.disabled_at is null
      )
  ),
  players as (
    select m.user_id
    from round c join public.competition_members m on m.competition_id = c.id
    where m.membership_status = 'joined' and m.accepted_rule_version = c.rule_version
  ),
  days as (
    select distinct s.submitted_by as user_id,
      (s.occurred_at_snapshot at time zone c.timezone)::date as earned_day
    from round c join public.competition_submissions s on s.competition_id = c.id
    join players p on p.user_id = s.submitted_by
    where s.status = 'accepted' and s.transaction_type_snapshot = 'income'
      and s.occurred_at_snapshot >= c.starts_at and s.occurred_at_snapshot < c.ends_at
      and s.occurred_at_snapshot <= now()
  ),
  numbered_days as (
    -- Subtracting the row number gives consecutive dates the same group key.
    select user_id, earned_day, earned_day - row_number() over (partition by user_id order by earned_day)::int as streak_start
    from days
  ),
  streaks as (
    select user_id, count(*)::int as length, max(earned_day) as last_day
    from numbered_days group by user_id, streak_start
  ),
  stats as (
    select s.user_id, sum(s.length)::int as earning_days, max(s.length) as best_streak,
      max(s.length) filter (where s.last_day >= c.reference_day - 1) as current_streak
    from streaks s cross join round c group by s.user_id
  )
  select p.id, p.username, coalesce(p.display_name, 'Former participant'), p.avatar_path,
    coalesce(s.earning_days, 0), coalesce(s.current_streak, 0), coalesce(s.best_streak, 0),
    case when s.earning_days > 0 then dense_rank() over (order by s.earning_days desc nulls last)::int end
  from players m join public.profiles p on p.id = m.user_id
  left join stats s on s.user_id = m.user_id
  order by s.earning_days desc nulls last, p.username, p.id;
$$;

revoke execute on function public.earning_days_leaderboard(uuid) from public, anon;
grant execute on function public.earning_days_leaderboard(uuid) to authenticated;
