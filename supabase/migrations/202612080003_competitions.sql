create function public.save_profile(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid(); zone text := payload->>'timezone'; handle text := lower(trim(payload->>'username'));
begin
  if uid is null then raise exception 'Sign in first.' using errcode='42501'; end if;
  perform private.limit_action(uid,'profile',30);
  if not exists(select 1 from pg_timezone_names where name=zone) or handle is null or coalesce(trim(payload->>'display_name'),'')='' then raise exception 'Enter a valid profile and timezone.'; end if;
  if coalesce(payload->>'avatar_path','') <> '' and payload->>'avatar_path' !~ '^https://[^[:space:]]{1,500}$' then raise exception 'Use an HTTPS avatar URL.'; end if;
  insert into public.profiles(id,username,display_name,avatar_path,preferred_currency,timezone,onboarding_completed)
  values(uid,handle,trim(payload->>'display_name'),nullif(payload->>'avatar_path',''),payload->>'preferred_currency',zone,true)
  on conflict(id) do update set username=excluded.username,display_name=excluded.display_name,avatar_path=excluded.avatar_path,
    preferred_currency=excluded.preferred_currency,timezone=excluded.timezone,updated_at=now() where public.profiles.disabled_at is null;
  return uid;
end;
$$;
create function public.find_profile(handle text, cid uuid default null) returns table(id uuid,username text,display_name text,avatar_path text)
language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id();
begin
  perform private.limit_action(uid,'lookup',80);
  if cid is not null and not private.member(cid,uid) then return; end if;
  return query select p.id,p.username,p.display_name,p.avatar_path from public.profiles p where p.username=lower(trim(handle)) and p.disabled_at is null
    and (cid is null or private.member(cid,p.id)) and not exists(select 1 from public.user_blocks b where (b.user_id=uid and b.blocked_user_id=p.id) or (b.user_id=p.id and b.blocked_user_id=uid));
end;
$$;
create function public.member_profiles(cid uuid) returns table(id uuid,username text,display_name text,avatar_path text,membership_status text)
language sql stable security definer set search_path='' as $$
  select p.id,p.username,coalesce(p.display_name,'Former participant'),p.avatar_path,m.membership_status from public.competition_members m
  join public.profiles p on p.id=m.user_id where m.competition_id=cid and private.member(cid,auth.uid());
$$;
create function public.save_competition(payload jsonb, cid uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id(); c public.competitions; start_at timestamptz := (payload->>'starts_at')::timestamptz;
  end_at timestamptz := (payload->>'ends_at')::timestamptz; grace int := (payload->>'grace_hours')::int;
  zone text := payload->>'timezone'; new_version int := 1; max_group int;
begin
  perform private.limit_action(uid,'competition',30);
  if not exists(select 1 from pg_timezone_names where name=zone) or grace not between 0 and 336 or start_at is null or end_at is null or end_at<=start_at then raise exception 'Check the competition dates, timezone and grace period.'; end if;
  if coalesce(payload->>'cover_path','')<>'' and payload->>'cover_path' !~ '^https://[^[:space:]]{1,500}$' then raise exception 'Use an HTTPS cover URL.'; end if;
  select group_limit into max_group from private.configuration;
  if cid is not null then
    select * into c from public.competitions where id=cid for update;
    if not found or not private.organizer(cid,uid) then raise exception 'Competition unavailable.' using errcode='42501'; end if;
    if c.status not in ('draft','scheduled') or (c.status='scheduled' and (now()>=c.starts_at or start_at<=now())) then raise exception 'The rules have been locked.'; end if;
    new_version:=c.rule_version+1;
    if payload->>'competition_type'='duel' and (select count(*) from public.competition_members where competition_id=cid and membership_status='joined')>2 then raise exception 'A head-to-head challenge supports two participants.'; end if;
  end if;
  insert into public.competitions(id,created_by,name,description,cover_path,competition_type,base_currency,timezone,starts_at,ends_at,
    submission_deadline,review_deadline,scoring_type,target_amount_minor,verification_mode,participant_limit,rule_version)
  values(coalesce(cid,gen_random_uuid()),uid,trim(payload->>'name'),coalesce(payload->>'description',''),nullif(payload->>'cover_path',''),
    payload->>'competition_type',payload->>'base_currency',zone,start_at,end_at,end_at+make_interval(hours=>grace),end_at+make_interval(hours=>grace+24),
    payload->>'scoring_type',(payload->>'target_amount_minor')::bigint,payload->>'verification_mode',case when payload->>'competition_type'='duel' then 2 else max_group end,new_version)
  on conflict(id) do update set name=excluded.name,description=excluded.description,cover_path=excluded.cover_path,competition_type=excluded.competition_type,
    base_currency=excluded.base_currency,timezone=excluded.timezone,starts_at=excluded.starts_at,ends_at=excluded.ends_at,
    submission_deadline=excluded.submission_deadline,review_deadline=excluded.review_deadline,scoring_type=excluded.scoring_type,
    target_amount_minor=excluded.target_amount_minor,verification_mode=excluded.verification_mode,participant_limit=excluded.participant_limit,rule_version=excluded.rule_version
  returning id into cid;
  insert into public.competition_rules(competition_id,version,allowed_income_categories,eligible_expense_categories,proof_required,refund_policy,sharing_policy,custom_rules)
  values(cid,new_version,array(select lower(trim(value)) from jsonb_array_elements_text(payload->'allowed_income_categories')),
    array(select lower(trim(value)) from jsonb_array_elements_text(payload->'eligible_expense_categories')),
    (payload->>'proof_required')::boolean,(payload->>'refund_policy')::boolean,payload->>'sharing_policy',coalesce(payload->>'custom_rules',''));
  insert into public.competition_members(competition_id,user_id,membership_status,accepted_rule_version) values(cid,uid,'joined',new_version)
  on conflict(competition_id,user_id) do update set accepted_rule_version=excluded.accepted_rule_version,accepted_at=now();
  insert into public.competition_roles values(cid,uid,'organizer'),(cid,uid,'participant'),(cid,uid,'reviewer') on conflict do nothing;
  perform private.record_event(cid,uid,'rules_saved','competition',cid);
  return cid;
end;
$$;
create function public.publish_competition(cid uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id(); c public.competitions;
begin
  select * into c from public.competitions where id=cid for update;
  if not found or not private.organizer(cid,uid) then raise exception 'Competition unavailable.' using errcode='42501'; end if;
  if c.status<>'draft' then return cid; end if;
  if c.ends_at<=now() then raise exception 'Update the dates before publishing.'; end if;
  update public.competitions set status=case when c.starts_at<=now() then 'active' else 'scheduled' end,
    rules_locked_at=case when c.starts_at<=now() then now() end where id=cid;
  perform private.record_event(cid,uid,'published','competition',cid);
  return cid;
end;
$$;
create function public.create_invitation(cid uuid, handle text default null, neutral boolean default false) returns text language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id(); invited uuid; c public.competitions; raw text := encode(extensions.gen_random_bytes(32),'hex'); iid uuid;
begin
  perform private.limit_action(uid,'invite',40);
  select * into c from public.competitions where id=cid for update;
  if not found or not private.organizer(cid,uid) or c.status not in ('draft','scheduled') or c.starts_at<=now() then raise exception 'Registration is closed or unavailable.'; end if;
  if nullif(trim(handle),'') is not null then
    select p.id into invited from public.profiles p where p.username=lower(trim(handle)) and p.disabled_at is null and p.id<>uid
      and not exists(select 1 from public.user_blocks b where (b.user_id=uid and b.blocked_user_id=p.id) or (b.user_id=p.id and b.blocked_user_id=uid));
    if invited is null then raise exception 'That username is unavailable.'; end if;
  end if;
  if neutral and invited is null then raise exception 'Invite referees by exact username.'; end if;
  insert into public.invitations(competition_id,created_by,invited_user_id,token_hash,expires_at,max_uses,referee)
  values(cid,uid,invited,extensions.digest(raw,'sha256'),least(c.starts_at,now()+interval '7 days'),case when invited is not null then 1 else c.participant_limit-1 end,neutral) returning id into iid;
  if invited is not null then perform private.notify(invited,'invitations','You’re invited',c.name,iid,'invitation:'||iid); end if;
  return raw;
end;
$$;
create function public.invitation_preview(token text, invitation uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',i.id,'referee',i.referee,'competition',jsonb_build_object('name',c.name,'description',c.description,'scoring_type',c.scoring_type,
    'starts_at',c.starts_at,'ends_at',c.ends_at,'timezone',c.timezone,'base_currency',c.base_currency,'verification_mode',c.verification_mode,
    'target_amount_minor',c.target_amount_minor::text,'competition_type',c.competition_type,'submission_deadline',c.submission_deadline,'review_deadline',c.review_deadline),
    'rules',jsonb_build_object('version',r.version,'allowed_income_categories',r.allowed_income_categories,'eligible_expense_categories',r.eligible_expense_categories,
    'proof_required',r.proof_required,'refund_policy',r.refund_policy,'sharing_policy',r.sharing_policy,'custom_rules',r.custom_rules))
  from public.invitations i join public.competitions c on c.id=i.competition_id join public.competition_rules r on r.competition_id=c.id and r.version=c.rule_version
  where ((token ~ '^[a-f0-9]{64}$' and i.token_hash=extensions.digest(token,'sha256')) or (i.id=invitation and i.invited_user_id=auth.uid()))
    and (i.invited_user_id is null or i.invited_user_id=auth.uid()) and i.status='open' and i.use_count<i.max_uses and i.expires_at>now()
    and c.status in ('draft','scheduled') and c.starts_at>now();
$$;
create function public.accept_invitation(token text, invitation uuid, version int) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id(); i public.invitations; c public.competitions; cid uuid;
begin
  perform private.limit_action(uid,'accept_invite',40);
  select competition_id into cid from public.invitations where (token ~ '^[a-f0-9]{64}$' and token_hash=extensions.digest(token,'sha256')) or (id=invitation and invited_user_id=uid);
  select * into c from public.competitions where id=cid for update;
  select * into i from public.invitations where competition_id=cid and ((token ~ '^[a-f0-9]{64}$' and token_hash=extensions.digest(token,'sha256')) or (id=invitation and invited_user_id=uid)) for update;
  if i.id is null or (i.invited_user_id is not null and i.invited_user_id<>uid) or
    exists(select 1 from public.user_blocks b where (b.user_id=i.created_by and b.blocked_user_id=uid) or (b.user_id=uid and b.blocked_user_id=i.created_by)) then raise exception 'Invitation unavailable.'; end if;
  if exists(select 1 from public.invitation_redemptions where invitation_id=i.id and user_id=uid) then return cid; end if;
  if i.status<>'open' or i.expires_at<=now() or i.use_count>=i.max_uses or c.status not in ('draft','scheduled') or c.starts_at<=now() then raise exception 'This invitation is closed.'; end if;
  if version is distinct from c.rule_version then raise exception 'Review and accept the latest rules.'; end if;
  if exists(select 1 from public.competition_members where competition_id=cid and user_id=uid and membership_status in ('joined','referee')) then return cid; end if;
  if not i.referee and (select count(*) from public.competition_members where competition_id=cid and membership_status='joined')>=c.participant_limit then raise exception 'This challenge is full.'; end if;
  insert into public.competition_members(competition_id,user_id,membership_status,accepted_rule_version)
  values(cid,uid,case when i.referee then 'referee' else 'joined' end,version) on conflict(competition_id,user_id)
  do update set membership_status=excluded.membership_status,accepted_rule_version=version,accepted_at=now(),withdrawn_at=null;
  delete from public.competition_roles where competition_id=cid and user_id=uid and role='participant' and i.referee;
  insert into public.competition_roles values(cid,uid,'reviewer') on conflict do nothing;
  if not i.referee then insert into public.competition_roles values(cid,uid,'participant') on conflict do nothing; end if;
  insert into public.invitation_redemptions(invitation_id,user_id) values(i.id,uid);
  update public.invitations set use_count=use_count+1 where id=i.id;
  perform private.record_event(cid,uid,'participant_joined','competition',cid);
  perform private.notify(i.created_by,'invitations','Invitation accepted',c.name,cid,'joined:'||cid||':'||uid);
  return cid;
end;
$$;
create function public.invitation_decision(invitation uuid, decision text) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id();
begin
  update public.invitations set status=decision where id=invitation and status='open' and use_count<max_uses
    and ((decision='revoked' and private.organizer(competition_id,uid)) or (decision='declined' and invited_user_id=uid and use_count=0));
  if not found then raise exception 'Invitation unavailable.'; end if;
end;
$$;
create function public.accept_rules(cid uuid, version int) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id(); c public.competitions;
begin
  select * into c from public.competitions where id=cid for update;
  if not found or c.starts_at<=now() or c.status not in ('scheduled','draft') or c.rule_version is distinct from version then raise exception 'Rule acceptance has closed or the rules have changed.'; end if;
  update public.competition_members set accepted_rule_version=version,accepted_at=now() where competition_id=cid and user_id=uid and membership_status in ('joined','referee');
  if not found then raise exception 'Membership unavailable.'; end if;
end;
$$;
create function public.withdraw_competition(cid uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id(); c public.competitions;
begin
  select * into c from public.competitions where id=cid for update;
  if not found or c.status in ('completed','cancelled') or now()>=c.ends_at or private.organizer(cid,uid) then raise exception 'Withdrawal is unavailable.'; end if;
  update public.competition_members set membership_status='withdrawn',withdrawn_at=now() where competition_id=cid and user_id=uid and membership_status<>'withdrawn';
  if found then perform private.record_event(cid,uid,'participant_withdrew','competition',cid); end if;
end;
$$;
create function public.cancel_competition(cid uuid, reason text) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id();
begin
  if coalesce(length(trim(reason)),0) not between 3 and 1000 then raise exception 'Provide a cancellation reason.'; end if;
  update public.competitions set status='cancelled',cancellation_reason=trim(reason) where id=cid and private.organizer(cid,uid) and status not in ('completed','cancelled') and now()<review_deadline;
  if not found then raise exception 'Cancellation is unavailable.'; end if;
  perform private.record_event(cid,uid,'cancelled','competition',cid);
end;
$$;
