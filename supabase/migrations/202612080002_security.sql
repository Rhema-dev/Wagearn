create function private.member(cid uuid, uid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.competition_members where competition_id=cid and user_id=uid);
$$;
create function private.organizer(cid uuid, uid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.competition_roles where competition_id=cid and user_id=uid and role='organizer');
$$;
create function private.reviewer(cid uuid, uid uuid, owner_id uuid) returns boolean language sql stable security definer set search_path='' as $$
  select uid<>owner_id and exists(
    select 1 from public.competition_roles r join public.competition_members m using(competition_id,user_id)
    join public.competitions c on c.id=m.competition_id
    where r.competition_id=cid and r.user_id=uid and r.role='reviewer' and m.membership_status in ('joined','referee') and m.accepted_rule_version=c.rule_version
  );
$$;
create function private.can_inspect(sid uuid, uid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.competition_submissions s where s.id=sid and (s.submitted_by=uid or private.reviewer(s.competition_id,uid,s.submitted_by)));
$$;
create function private.proof_access(pid uuid, uid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.payment_proofs p where p.id=pid and (
    p.uploaded_by=uid or exists(select 1 from public.submission_proofs sp join public.competition_submissions s on s.id=sp.submission_id
      where sp.proof_id=p.id and private.reviewer(s.competition_id,uid,s.submitted_by))));
$$;
create function private.current_user_id() returns uuid language plpgsql stable security definer set search_path='' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists(select 1 from public.profiles where id=uid and onboarding_completed and disabled_at is null) then
    raise exception 'Complete your account setup first.' using errcode='42501';
  end if;
  return uid;
end;
$$;
create function private.limit_action(uid uuid, op text, max_hits int) returns void language plpgsql security definer set search_path='' as $$
declare count_hits int;
begin
  insert into private.rate_windows values(uid,op,date_trunc('hour',now()),1) on conflict(user_id,operation,window_at)
  do update set hits=private.rate_windows.hits+1 returning hits into count_hits;
  if count_hits>max_hits then raise exception 'Too many requests. Try again later.'; end if;
end;
$$;
create function private.notify(uid uuid, kind text, headline text, message text, entity uuid, dedupe text) returns void language sql security definer set search_path='' as $$
  insert into public.notifications(user_id,type,title,body,related_entity_id,deduplication_key)
  select uid,kind,headline,message,entity,dedupe where not exists(select 1 from public.notification_preferences where user_id=uid and preference_key=kind and not enabled)
  on conflict(user_id,deduplication_key) do nothing;
$$;
create function private.record_event(cid uuid, uid uuid, event text, entity_type text, entity uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  insert into public.activities(competition_id,actor_id,activity_type) values(cid,uid,event);
  insert into public.audit_logs(competition_id,actor_id,action,entity_type,entity_id) values(cid,uid,event,entity_type,entity);
end;
$$;

do $$ declare t text; begin
  foreach t in array array['currencies','profiles','competitions','competition_rules','competition_members','competition_roles',
    'invitations','invitation_redemptions','income_categories','income_sources','transactions','competition_submissions','payment_proofs',
    'submission_proofs','submission_reviews','disputes','financial_goals','leaderboard_snapshots','wrapped_reports','activities','notifications',
    'notification_preferences','audit_logs','user_reports','user_blocks','deletion_requests'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon, authenticated',t);
  end loop;
end $$;
grant select on public.currencies to anon,authenticated;
grant select on public.profiles,public.competitions,public.competition_rules,public.competition_members,public.competition_roles,
  public.income_categories,public.income_sources,public.transactions,public.competition_submissions,public.submission_proofs,
  public.submission_reviews,public.disputes,public.financial_goals,public.leaderboard_snapshots,public.wrapped_reports,
  public.activities,public.notifications,public.notification_preferences,public.user_blocks,public.deletion_requests to authenticated;
grant select (id,transaction_id,uploaded_by,file_name,mime_type,file_size,created_at) on public.payment_proofs to authenticated;
grant select (id,competition_id,created_by,invited_user_id,referee,status,expires_at,max_uses,use_count,created_at) on public.invitations to authenticated;

create policy supported_currency on public.currencies for select to anon,authenticated using(true);
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy competition_access on public.competitions for select to authenticated using(private.member(id,(select auth.uid())));
create policy rules_access on public.competition_rules for select to authenticated using(private.member(competition_id,(select auth.uid())));
create policy membership_access on public.competition_members for select to authenticated using(private.member(competition_id,(select auth.uid())));
create policy role_access on public.competition_roles for select to authenticated using(private.member(competition_id,(select auth.uid())));
create policy invitation_access on public.invitations for select to authenticated using(private.organizer(competition_id,(select auth.uid())) or invited_user_id=(select auth.uid()));
create policy personal_categories on public.income_categories for select to authenticated using(user_id is null or user_id=(select auth.uid()));
create policy personal_sources on public.income_sources for select to authenticated using(user_id=(select auth.uid()));
create policy personal_ledger on public.transactions for select to authenticated using(user_id=(select auth.uid()));
create policy submission_private on public.competition_submissions for select to authenticated using(submitted_by=(select auth.uid()) or private.reviewer(competition_id,(select auth.uid()),submitted_by));
create policy proof_private on public.payment_proofs for select to authenticated using(private.proof_access(id,(select auth.uid())));
create policy proof_link_private on public.submission_proofs for select to authenticated using(private.can_inspect(submission_id,(select auth.uid())));
create policy review_private on public.submission_reviews for select to authenticated using(private.can_inspect(submission_id,(select auth.uid())));
create policy dispute_private on public.disputes for select to authenticated using(raised_by=(select auth.uid()) or private.can_inspect(submission_id,(select auth.uid())));
create policy personal_goals on public.financial_goals for select to authenticated using(user_id=(select auth.uid()));
create policy ranking_access on public.leaderboard_snapshots for select to authenticated using(private.member(competition_id,(select auth.uid())));
create policy report_access on public.wrapped_reports for select to authenticated using(private.member(competition_id,(select auth.uid())) and (user_id is null or user_id=(select auth.uid())));
create policy activity_access on public.activities for select to authenticated using(private.member(competition_id,(select auth.uid())));
create policy personal_notifications on public.notifications for select to authenticated using(user_id=(select auth.uid()));
create policy personal_preferences on public.notification_preferences for select to authenticated using(user_id=(select auth.uid()));
create policy personal_blocks on public.user_blocks for select to authenticated using(user_id=(select auth.uid()));
create policy personal_deletion on public.deletion_requests for select to authenticated using(user_id=(select auth.uid()));

-- Storage is private and restricted to the server. RLS independently denies ordinary API access.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('payment-proofs','payment-proofs',false,10485760,array['image/png','image/jpeg','image/webp','application/pdf']) on conflict(id) do nothing;
create policy protect_wagearn_proofs on storage.objects as restrictive for all to anon,authenticated
using(bucket_id <> 'payment-proofs') with check(bucket_id <> 'payment-proofs');

revoke execute on all functions in schema private from public,anon,authenticated;
grant execute on function private.member(uuid,uuid),private.organizer(uuid,uuid),private.reviewer(uuid,uuid,uuid),private.can_inspect(uuid,uuid),private.proof_access(uuid,uuid) to authenticated;
