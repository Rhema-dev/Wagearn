create function public.mark_notifications(nid uuid default null) returns void language sql security definer set search_path='' as $$
  update public.notifications set read_at=now() where user_id=auth.uid() and read_at is null and (nid is null or id=nid);
$$;
create function public.set_notification_preference(kind text, is_enabled boolean) returns void language sql security definer set search_path='' as $$
  insert into public.notification_preferences values(private.current_user_id(),kind,is_enabled) on conflict(user_id,preference_key) do update set enabled=excluded.enabled;
$$;
create function public.save_goal(payload jsonb) returns void language sql security definer set search_path='' as $$
  insert into public.financial_goals(user_id,title,target_amount_minor,currency,starts_at,ends_at)
  values(private.current_user_id(),trim(payload->>'title'),(payload->>'target_amount_minor')::bigint,payload->>'currency',(payload->>'starts_at')::timestamptz,(payload->>'ends_at')::timestamptz);
$$;
create function public.report_member(cid uuid, target uuid, reason text, block_user boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id();
begin
  perform private.limit_action(uid,'report',10);
  if uid=target or not private.member(cid,uid) or not private.member(cid,target) then raise exception 'Participant unavailable.'; end if;
  insert into public.user_reports(reporter_id,reported_user_id,competition_id,reason) values(uid,target,cid,trim(reason));
  if block_user then insert into public.user_blocks values(uid,target) on conflict do nothing; end if;
end;
$$;
create function public.request_account_deletion() returns void language sql security definer set search_path='' as $$
  insert into public.deletion_requests(user_id) values(private.current_user_id()) on conflict do nothing;
$$;
create function public.expired_proofs() returns table(id uuid,storage_path text) language sql stable security definer set search_path='' as $$
  select p.id,p.storage_path from public.payment_proofs p cross join private.configuration cfg
  where p.created_at < now()-make_interval(days=>cfg.retention_days)
    and not exists(select 1 from public.submission_proofs sp join public.competition_submissions s on s.id=sp.submission_id
      join public.competitions c on c.id=s.competition_id where sp.proof_id=p.id and c.status not in ('completed','cancelled') and now()<c.review_deadline)
  order by p.created_at limit 100;
$$;
create function public.remove_proof_record(pid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  delete from public.submission_proofs where proof_id=pid;
  delete from public.payment_proofs where id=pid;
end;
$$;
create function private.anonymize_profile(uid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.deletion_requests where user_id=uid) then raise exception 'Approval requires a deletion request.'; end if;
  if exists(select 1 from public.payment_proofs where uploaded_by=uid) then raise exception 'Resolve retained evidence and remove its storage objects before anonymizing the profile.'; end if;
  update public.profiles set username=null,display_name=null,avatar_path=null,disabled_at=now(),onboarding_completed=false where id=uid;
  update public.transactions set related_transaction_id=null where user_id=uid;
  delete from public.transactions t where t.user_id=uid and not exists(select 1 from public.competition_submissions where transaction_id=t.id);
  update public.transactions set title='Removed transaction',payment_method=null,private_notes=null,transaction_reference=null,source_id=null,category_id=null where user_id=uid;
  update public.competition_submissions set shared_title=null where submitted_by=uid;
  delete from public.income_sources where user_id=uid;
  delete from public.income_categories where user_id=uid;
  delete from public.notifications where user_id=uid;
  delete from public.notification_preferences where user_id=uid;
  delete from public.financial_goals where user_id=uid;
end;
$$;

revoke execute on all functions in schema private from public,anon,authenticated;
grant execute on function private.member(uuid,uuid),private.organizer(uuid,uuid),private.reviewer(uuid,uuid,uuid),private.can_inspect(uuid,uuid),private.proof_access(uuid,uuid) to authenticated;
revoke execute on function public.invitation_preview(text,uuid),public.save_profile(jsonb),public.find_profile(text,uuid),public.member_profiles(uuid),public.save_competition(jsonb,uuid),
  public.publish_competition(uuid),public.create_invitation(uuid,text,boolean),public.accept_invitation(text,uuid,int),public.invitation_decision(uuid,text),
  public.accept_rules(uuid,int),public.withdraw_competition(uuid),public.cancel_competition(uuid,text),public.save_transaction(jsonb,uuid),
  public.proof_location(uuid),public.proof_warnings(uuid),public.submit_transaction(uuid,uuid,jsonb,uuid),public.review_submission(uuid,text,text),
  public.accepted_entries(uuid),public.get_leaderboard(uuid,timestamptz,timestamptz),public.competition_timeline(uuid),public.create_rematch(uuid,timestamptz,timestamptz,boolean),
  public.mark_notifications(uuid),public.set_notification_preference(text,boolean),public.save_goal(jsonb),public.report_member(uuid,uuid,text,boolean),
  public.request_account_deletion(),public.register_proof(uuid,uuid,uuid,text,text,int,text),public.expired_proofs(),public.remove_proof_record(uuid)
  from public,anon,authenticated;
grant execute on function public.invitation_preview(text,uuid) to anon,authenticated;
grant execute on function public.save_profile(jsonb),public.find_profile(text,uuid),public.member_profiles(uuid),public.save_competition(jsonb,uuid),
  public.publish_competition(uuid),public.create_invitation(uuid,text,boolean),public.accept_invitation(text,uuid,int),public.invitation_decision(uuid,text),
  public.accept_rules(uuid,int),public.withdraw_competition(uuid),public.cancel_competition(uuid,text),public.save_transaction(jsonb,uuid),
  public.proof_location(uuid),public.proof_warnings(uuid),public.submit_transaction(uuid,uuid,jsonb,uuid),public.review_submission(uuid,text,text),
  public.accepted_entries(uuid),public.get_leaderboard(uuid,timestamptz,timestamptz),public.competition_timeline(uuid),public.create_rematch(uuid,timestamptz,timestamptz,boolean),
  public.mark_notifications(uuid),public.set_notification_preference(text,boolean),public.save_goal(jsonb),public.report_member(uuid,uuid,text,boolean),
  public.request_account_deletion() to authenticated;
grant execute on function public.register_proof(uuid,uuid,uuid,text,text,int,text), public.expired_proofs(),public.remove_proof_record(uuid) to service_role;
