create function private.ranks(cid uuid, since_at timestamptz default null, until_at timestamptz default null)
returns table(user_id uuid,score bigint,gross bigint,expenses bigint,rank int) language sql stable security definer set search_path='' as $$
  with totals as (
    select m.user_id,m.membership_status,coalesce(sum(s.contribution_amount_minor),0)::bigint as score,
      coalesce(sum(s.converted_amount_minor) filter(where s.transaction_type_snapshot='income'),0)::bigint as gross,
      coalesce(sum(s.converted_amount_minor) filter(where s.transaction_type_snapshot='business_expense'),0)::bigint as expenses
    from public.competition_members m join public.competitions c on c.id=m.competition_id
    left join public.competition_submissions s on s.competition_id=m.competition_id and s.submitted_by=m.user_id and s.status='accepted'
      and (since_at is null or s.occurred_at_snapshot>=since_at) and (until_at is null or s.occurred_at_snapshot<until_at)
    where m.competition_id=cid and m.membership_status<>'referee' and m.accepted_rule_version=c.rule_version group by m.user_id,m.membership_status
  ) select user_id,score,gross,expenses,case when membership_status='joined' then dense_rank() over(partition by membership_status order by score desc)::int end from totals;
$$;
create function public.get_leaderboard(cid uuid, since_at timestamptz default null, until_at timestamptz default null)
returns table(user_id uuid,username text,display_name text,avatar_path text,score text,gross text,expenses text,rank int,prior_rank int,progress text)
language sql stable security definer set search_path='' as $$
  with access as (select * from public.competitions where id=cid and private.member(id,auth.uid())),
  ranked as (
    select s.user_id,s.score_amount_minor as score,s.gross_amount_minor as gross,s.expense_amount_minor as expenses,s.rank
    from public.leaderboard_snapshots s join access c on c.id=s.competition_id where c.status='completed' and s.is_final and since_at is null and until_at is null
    union all
    select r.* from access c cross join lateral private.ranks(c.id,since_at,until_at) r where c.status<>'completed' or since_at is not null or until_at is not null
  ) select p.id,p.username,coalesce(p.display_name,'Former participant'),p.avatar_path,r.score::text,r.gross::text,r.expenses::text,r.rank,
    (select snap.rank from public.leaderboard_snapshots snap where snap.competition_id=cid and snap.user_id=r.user_id and not snap.is_final and snap.snapshot_at<now()-interval '1 day' order by snap.snapshot_at desc limit 1),
    case when c.target_amount_minor>0 then round(r.score::numeric*100/c.target_amount_minor,2)::text end
  from ranked r join public.profiles p on p.id=r.user_id cross join access c order by r.rank nulls last,p.username;
$$;
create function public.competition_timeline(cid uuid) returns table(day date,gross text,net text,payments bigint) language sql stable security definer set search_path='' as $$
  select (s.occurred_at_snapshot at time zone c.timezone)::date as day,
    coalesce(sum(s.converted_amount_minor) filter(where s.transaction_type_snapshot='income'),0)::text,
    sum(s.contribution_amount_minor)::text,count(*) filter(where s.transaction_type_snapshot='income')
  from public.competition_submissions s join public.competitions c on c.id=s.competition_id
  where c.id=cid and s.status='accepted' and private.member(cid,auth.uid()) group by 1 order by 1;
$$;
create function private.snapshot(cid uuid, taken timestamptz, final boolean) returns void language plpgsql security definer set search_path='' as $$
declare movement record; title text;
begin
  if not final and exists(select 1 from public.leaderboard_snapshots where competition_id=cid and snapshot_at=taken and not is_final) then return; end if;
  insert into public.leaderboard_snapshots(competition_id,user_id,score_amount_minor,gross_amount_minor,expense_amount_minor,rank,snapshot_at,is_final)
  select cid,user_id,score,gross,expenses,rank,taken,final from private.ranks(cid) on conflict do nothing;
  if final then return; end if;
  select name into title from public.competitions where id=cid;
  for movement in select s.user_id,s.rank from public.leaderboard_snapshots s
    join lateral (select prior.rank from public.leaderboard_snapshots prior where prior.competition_id=cid and prior.user_id=s.user_id
      and not prior.is_final and prior.snapshot_at<taken order by prior.snapshot_at desc limit 1) previous on previous.rank<>s.rank
    where s.competition_id=cid and s.snapshot_at=taken and not s.is_final and s.rank is not null
  loop
    perform private.notify(movement.user_id,'rank',case when movement.rank=1 then 'You reached first place' else 'Your challenge rank changed' end,title,cid,'rank:'||cid||':'||taken);
    perform private.record_event(cid,movement.user_id,case when movement.rank=1 then 'new_leader' else 'rank_changed' end,'competition',cid);
  end loop;
end;
$$;
create function private.wrapped_data(cid uuid, uid uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
  with c as (select * from public.competitions where id=cid),
  entries as (select s.*,(s.occurred_at_snapshot at time zone c.timezone)::date as earned_day from public.competition_submissions s cross join c
    where s.competition_id=cid and s.status='accepted' and (uid is null or s.submitted_by=uid)),
  income as (select * from entries where transaction_type_snapshot='income'),
  days as (select earned_day,sum(converted_amount_minor) as total from income group by earned_day),
  totals as (select coalesce(sum(converted_amount_minor),0) total,count(*) payments,max(converted_amount_minor) largest,count(distinct earned_day) earning_days from income),
  final as (select * from public.leaderboard_snapshots where competition_id=cid and is_final),
  history as (select * from public.leaderboard_snapshots where competition_id=cid and (uid is null or user_id=uid)),
  comeback as (select f.user_id,max(h.rank)-f.rank as improvement from final f join history h using(user_id)
    where f.rank is not null and h.rank is not null group by f.user_id,f.rank having max(h.rank)>f.rank order by improvement desc,f.user_id limit 1),
  growth as (select coalesce(sum(converted_amount_minor) filter(where occurred_at_snapshot<c.starts_at+(c.ends_at-c.starts_at)/2),0) first_half,
    coalesce(sum(converted_amount_minor) filter(where occurred_at_snapshot>=c.starts_at+(c.ends_at-c.starts_at)/2),0) second_half from income cross join c)
  select jsonb_build_object('gross',totals.total::text,'payments',totals.payments,'largest',totals.largest::text,'earning_days',totals.earning_days,
    'net',(select coalesce(sum(contribution_amount_minor),0)::text from entries),'best_day',(select earned_day from days order by total desc,earned_day limit 1),
    'best_day_amount',(select total::text from days order by total desc,earned_day limit 1),
    'top_category',(select category_snapshot from income where category_snapshot is not null group by category_snapshot order by sum(converted_amount_minor) desc,category_snapshot limit 1),
    'rank',(select rank from final where user_id=uid), 'participant_count',(select count(*) from final),
    'leader_count',(select count(distinct user_id) from history where rank=1),
    'comeback',(select improvement from comeback),'comeback_user',(select user_id::text from comeback),
    'growth',case when growth.first_half>0 then round((growth.second_half-growth.first_half)*100/growth.first_half,1)::text end,
    'progress',case when c.target_amount_minor>0 then round((select coalesce(sum(contribution_amount_minor),0) from entries)*100/c.target_amount_minor,1)::text end,
    'duration_days',greatest(1,ceil(extract(epoch from c.ends_at-c.starts_at)/86400)),
    'rank_history',coalesce((select jsonb_agg(jsonb_build_object('at',snapshot_at,'rank',rank) order by snapshot_at) from (select snapshot_at,rank from history where uid is not null and rank is not null order by snapshot_at desc limit 90) h),'[]'))
  from totals cross join c cross join growth;
$$;
create function private.finalize_competition(cid uuid) returns void language plpgsql security definer set search_path='' as $$
declare c public.competitions; person uuid;
begin
  select * into c from public.competitions where id=cid for update;
  if not found or c.status not in ('active','under_review','scheduled') or now()<c.review_deadline then return; end if;
  update public.disputes set status='resolved', resolution='Review window closed without an independent decision. Entry excluded from final scores.',resolved_at=now()
    where status='open' and submission_id in (select id from public.competition_submissions where competition_id=cid and status='disputed');
  insert into public.audit_logs(competition_id,action,entity_type,entity_id)
    select cid,'expired_unresolved','submission',id from public.competition_submissions where competition_id=cid and status in ('pending','disputed');
  update public.competition_submissions set status='rejected' where competition_id=cid and status in ('pending','disputed');
  perform private.snapshot(cid,c.review_deadline,true);
  insert into public.wrapped_reports(competition_id,user_id,report_type,statistics_json) values(cid,null,'competition',private.wrapped_data(cid)) on conflict do nothing;
  for person in select distinct user_id from public.leaderboard_snapshots where competition_id=cid and is_final loop
    insert into public.wrapped_reports(competition_id,user_id,report_type,statistics_json) values(cid,person,'personal',private.wrapped_data(cid,person)) on conflict do nothing;
  end loop;
  update public.competitions set status='completed',completed_at=now(),rules_locked_at=coalesce(rules_locked_at,starts_at) where id=cid;
  perform private.record_event(cid,null,'completed','competition',cid);
  for person in select user_id from public.competition_members where competition_id=cid loop
    perform private.notify(person,'competition','Your challenge Wrapped is ready',c.name,cid,'wrapped:'||cid);
  end loop;
end;
$$;
create function private.process_competition_lifecycle() returns void language plpgsql security definer set search_path='' as $$
declare c public.competitions; uid uuid; next_state text; updated_event text;
begin
  for c in select * from public.competitions where status in ('scheduled','active','under_review') order by id for update skip locked loop
    if now()>=c.review_deadline then perform private.finalize_competition(c.id); continue; end if;
    next_state:=case when now()>=c.ends_at then 'under_review' when now()>=c.starts_at then 'active' else 'scheduled' end;
    if c.status<>next_state then
      update public.competitions set status=next_state,rules_locked_at=coalesce(rules_locked_at,c.starts_at) where id=c.id;
      updated_event:=case when next_state='active' then 'started' else 'under_review' end;
      perform private.record_event(c.id,null,updated_event,'competition',c.id);
      for uid in select user_id from public.competition_members where competition_id=c.id and membership_status<>'withdrawn' loop
        perform private.notify(uid,'competition',case when next_state='active' then 'Your challenge is live' else 'Final review has started' end,c.name,c.id,updated_event||':'||c.id);
      end loop;
    end if;
    if next_state<>'scheduled' then perform private.snapshot(c.id,date_trunc('hour',now()),false); end if;
    if (next_state='scheduled' and c.starts_at<=now()+interval '1 day') or (next_state='active' and c.ends_at<=now()+interval '1 day') then
      for uid in select user_id from public.competition_members where competition_id=c.id and membership_status='joined' loop
        perform private.notify(uid,'competition',case when next_state='scheduled' then 'Your challenge starts soon' else 'Your challenge ends soon' end,c.name,c.id,'soon:'||next_state||':'||c.id);
      end loop;
    end if;
  end loop;
  update public.invitations set status='expired' where status='open' and expires_at<=now();
  delete from private.rate_windows where window_at<now()-interval '2 days';
end;
$$;
create function public.create_rematch(cid uuid, starts timestamptz, ends timestamptz, notify_previous boolean default true) returns uuid language plpgsql security definer set search_path='' as $$
declare c public.competitions; r public.competition_rules; nid uuid; person record;
begin
  select * into c from public.competitions where id=cid and status='completed' and private.member(id,private.current_user_id());
  if not found or starts<=now() then raise exception 'Choose a future start for the rematch.'; end if;
  select * into r from public.competition_rules where competition_id=cid and version=c.rule_version;
  nid:=public.save_competition(jsonb_build_object('name',c.name,'description',c.description,'cover_path',c.cover_path,'competition_type',c.competition_type,
    'base_currency',c.base_currency,'timezone',c.timezone,'starts_at',starts,'ends_at',ends,'grace_hours',extract(epoch from c.submission_deadline-c.ends_at)::int/3600,
    'scoring_type',c.scoring_type,'target_amount_minor',c.target_amount_minor,'verification_mode',c.verification_mode,'allowed_income_categories',r.allowed_income_categories,
    'eligible_expense_categories',r.eligible_expense_categories,'proof_required',r.proof_required,'refund_policy',r.refund_policy,'sharing_policy',r.sharing_policy,'custom_rules',r.custom_rules));
  if notify_previous then
    for person in select p.username,m.membership_status from public.competition_members m join public.profiles p on p.id=m.user_id
      where m.competition_id=cid and m.user_id<>auth.uid() and m.membership_status<>'withdrawn' and p.disabled_at is null and p.username is not null
        and not exists(select 1 from public.user_blocks b where (b.user_id=auth.uid() and b.blocked_user_id=p.id) or (b.user_id=p.id and b.blocked_user_id=auth.uid())) limit 39 loop
      perform public.create_invitation(nid,person.username,person.membership_status='referee');
    end loop;
  end if;
  return nid;
end;
$$;
