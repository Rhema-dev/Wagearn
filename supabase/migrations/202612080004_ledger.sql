create function public.save_transaction(payload jsonb, tid uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id(); kind text := payload->>'transaction_type'; category uuid; source uuid;
  happened timestamptz := (payload->>'occurred_at')::timestamptz; related uuid := nullif(payload->>'related_transaction_id','')::uuid;
begin
  perform private.limit_action(uid,'ledger',200);
  if happened is null or happened>now()+interval '5 minutes' then raise exception 'Enter a transaction time that has already occurred.'; end if;
  if tid is not null then
    perform 1 from public.transactions where id=tid and user_id=uid for update;
    if not found then raise exception 'Transaction unavailable.' using errcode='42501'; end if;
  end if;
  if related is not null and (related=tid or not exists(select 1 from public.transactions where id=related and user_id=uid and transaction_type='income')) then raise exception 'The related transaction is unavailable.'; end if;
  if nullif(trim(payload->>'category'),'') is not null then
    select id into category from public.income_categories where (user_id is null or user_id=uid) and lower(name)=lower(trim(payload->>'category'))
      and type=case when kind='business_expense' then 'business_expense' else 'income' end order by user_id nulls first limit 1;
    if category is null then
      insert into public.income_categories(user_id,name,type) values(uid,trim(payload->>'category'),case when kind='business_expense' then 'business_expense' else 'income' end)
      on conflict(user_id,type,lower(name)) do update set name=public.income_categories.name returning id into category;
    end if;
  end if;
  if nullif(trim(payload->>'source'),'') is not null then
    insert into public.income_sources(user_id,name) values(uid,trim(payload->>'source')) on conflict(user_id,name) do update set name=excluded.name returning id into source;
  end if;
  insert into public.transactions(id,user_id,transaction_type,title,amount_minor,currency,category_id,source_id,occurred_at,payment_method,private_notes,transaction_reference,related_transaction_id)
  values(coalesce(tid,gen_random_uuid()),uid,kind,trim(payload->>'title'),(payload->>'amount_minor')::bigint,payload->>'currency',category,source,happened,
    nullif(payload->>'payment_method',''),nullif(payload->>'private_notes',''),nullif(payload->>'transaction_reference',''),related)
  on conflict(id) do update set title=excluded.title,transaction_type=excluded.transaction_type,amount_minor=excluded.amount_minor,currency=excluded.currency,
    category_id=excluded.category_id,source_id=excluded.source_id,occurred_at=excluded.occurred_at,payment_method=excluded.payment_method,
    private_notes=excluded.private_notes,transaction_reference=excluded.transaction_reference,related_transaction_id=excluded.related_transaction_id,updated_at=now()
  returning id into tid;
  return tid;
end;
$$;
create function public.register_proof(uid uuid, tid uuid, pid uuid, original_name text, mime text, size_bytes int, hash text) returns uuid
language plpgsql security definer set search_path='' as $$
begin
  perform private.limit_action(uid,'proof',40);
  perform 1 from public.transactions t join public.profiles p on p.id=t.user_id where t.id=tid and t.user_id=uid and p.disabled_at is null for update of t;
  if not found then raise exception 'Transaction unavailable.'; end if;
  if (select count(*) from public.payment_proofs where transaction_id=tid)>=5 then raise exception 'A transaction can have up to five files.'; end if;
  insert into public.payment_proofs(id,transaction_id,uploaded_by,storage_path,file_name,mime_type,file_size,file_hash)
  values(pid,tid,uid,uid::text||'/'||pid::text,left(original_name,120),mime,size_bytes,hash);
  return pid;
end;
$$;
create function public.proof_location(pid uuid) returns table(storage_path text,file_name text,mime_type text) language sql stable security definer set search_path='' as $$
  select p.storage_path,p.file_name,p.mime_type from public.payment_proofs p where p.id=pid and private.proof_access(pid,auth.uid());
$$;
create function public.proof_warnings(cid uuid) returns table(submission_id uuid) language sql stable security definer set search_path='' as $$
  select distinct s.id from public.competition_submissions s join public.submission_proofs sp on sp.submission_id=s.id
  join public.payment_proofs p on p.id=sp.proof_id join public.payment_proofs other on other.uploaded_by=p.uploaded_by and other.file_hash=p.file_hash and other.transaction_id<>p.transaction_id
  where s.competition_id=cid and private.can_inspect(s.id,auth.uid());
$$;
create function public.submit_transaction(cid uuid, tid uuid, payload jsonb, replaces uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id(); c public.competitions; r public.competition_rules; t public.transactions; prior public.competition_submissions;
  category text; rate numeric(30,12) := 1; raw_rate text := payload->>'conversion_rate'; rate_source text; rate_date date;
  amount numeric; contribution bigint; original_scale int; base_scale int; state text; sid uuid; reviewer_id uuid;
begin
  select * into c from public.competitions where id=cid for update;
  if not found or not exists(select 1 from public.competition_members where competition_id=cid and user_id=uid and membership_status='joined' and accepted_rule_version=c.rule_version) then raise exception 'Accept the current competition rules before submitting.'; end if;
  if c.status not in ('scheduled','active','under_review') or now()<c.starts_at or now()>=c.submission_deadline then raise exception 'Submissions are closed.'; end if;
  select * into t from public.transactions where id=tid and user_id=uid for update;
  if not found then raise exception 'Transaction unavailable.'; end if;
  if t.occurred_at<c.starts_at or t.occurred_at>=c.ends_at then raise exception 'The transaction occurred outside this round.'; end if;
  select * into r from public.competition_rules where competition_id=cid and version=c.rule_version;
  select lower(name) into category from public.income_categories where id=t.category_id;
  if r.proof_required and not exists(select 1 from public.payment_proofs where transaction_id=tid) then raise exception 'This challenge requires proof of payment.'; end if;
  select * into prior from public.competition_submissions where competition_id=cid and transaction_id=tid order by version desc limit 1;
  if prior.id is not null and prior.id is distinct from replaces then raise exception 'This transaction was already submitted. Send a correction from the transaction page.'; end if;
  if replaces is not null and (replaces is distinct from prior.id or prior.submitted_by<>uid or prior.status='disputed') then raise exception 'This submission cannot be corrected right now.'; end if;
  if t.currency<>c.base_currency then
    if raw_rate is null or raw_rate !~ '^[0-9]{1,18}(\.[0-9]{1,12})?$' then raise exception 'Enter a valid agreed exchange rate.'; end if;
    rate:=raw_rate::numeric; rate_source:=trim(payload->>'conversion_rate_source'); rate_date:=nullif(payload->>'conversion_rate_date','')::date;
    if rate<=0 or coalesce(length(rate_source),0) not between 2 and 160 or rate_date is null or rate_date>(t.occurred_at at time zone c.timezone)::date then raise exception 'Enter an agreed conversion rate, source and historical rate date.'; end if;
  end if;
  select precision into original_scale from public.currencies where code=t.currency;
  select precision into base_scale from public.currencies where code=c.base_currency;
  amount:=round((t.amount_minor::numeric * rate) * power(10::numeric,base_scale-original_scale));
  if amount not between 1 and 999999999999 then raise exception 'The converted amount is outside the supported range.'; end if;
  if t.transaction_type='income' and category=any(r.allowed_income_categories) then contribution:=amount;
  elsif t.transaction_type='business_expense' and c.scoring_type='net' and category=any(r.eligible_expense_categories) then contribution:=-amount;
  elsif t.transaction_type='refund' and r.refund_policy and category=any(r.allowed_income_categories) then contribution:=-amount;
  else raise exception 'This transaction is ineligible under the current rules.'; end if;
  state:=case when c.verification_mode='trust' and t.currency=c.base_currency and replaces is null then 'accepted' else 'pending' end;
  if prior.id is not null and prior.status in ('pending','accepted') then update public.competition_submissions set status='reversed' where id=prior.id; end if;
  insert into public.competition_submissions(competition_id,transaction_id,submitted_by,version,original_amount_minor,original_currency,
    conversion_rate,conversion_rate_source,conversion_rate_date,converted_amount_minor,contribution_amount_minor,transaction_type_snapshot,category_snapshot,
    occurred_at_snapshot,shared_title,status,accepted_at,supersedes_submission_id)
  values(cid,tid,uid,coalesce(prior.version,0)+1,t.amount_minor,t.currency,rate,rate_source,rate_date,amount,contribution,t.transaction_type,category,t.occurred_at,
    case when r.sharing_policy='details' and coalesce((payload->>'share_title')::boolean,false) then t.title end,state,case when state='accepted' then now() end,replaces)
  returning id into sid;
  insert into public.submission_proofs select sid,id from public.payment_proofs where transaction_id=tid;
  perform private.record_event(cid,uid,case when state='accepted' then 'earnings_accepted' else 'earnings_submitted' end,'submission',sid);
  if state='pending' then
    for reviewer_id in select user_id from public.competition_roles where competition_id=cid and role='reviewer' and private.reviewer(cid,user_id,uid) loop
      perform private.notify(reviewer_id,'review','Earnings ready to review',c.name,cid,'submission:'||sid);
    end loop;
  end if;
  return sid;
end;
$$;
create function public.review_submission(sid uuid, decision text, reason text default null) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid := private.current_user_id(); c public.competitions; s public.competition_submissions; cid uuid; challenger uuid; reviewer_id uuid; review_id uuid;
begin
  select competition_id into cid from public.competition_submissions where id=sid;
  select * into c from public.competitions where id=cid for update;
  select * into s from public.competition_submissions where id=sid for update;
  if s.id is null or c.status not in ('scheduled','active','under_review') or now()<c.starts_at or now()>=c.review_deadline then raise exception 'Review is closed.'; end if;
  if decision not in ('approve','reject','request','flag') or (decision<>'approve' and coalesce(length(trim(reason)),0) not between 3 and 1000) then raise exception 'Choose an action and provide a reason.'; end if;
  if decision='flag' and s.status='accepted' then
    if uid=s.submitted_by or not exists(select 1 from public.competition_members where competition_id=cid and user_id=uid and membership_status in ('joined','referee') and accepted_rule_version=c.rule_version) then raise exception 'You cannot dispute this submission.'; end if;
  elsif not private.reviewer(cid,uid,s.submitted_by) then raise exception 'An authorized independent reviewer is required.' using errcode='42501'; end if;
  select raised_by into challenger from public.disputes where submission_id=sid and status='open';
  if challenger=uid and decision in ('approve','reject') then raise exception 'The person who raised a dispute cannot resolve it.'; end if;
  if challenger is not null and decision in ('approve','reject') and coalesce(length(trim(reason)),0) not between 3 and 1000 then raise exception 'Explain how you resolved the dispute.'; end if;
  if (decision='flag' and s.status not in ('pending','accepted')) or (decision<>'flag' and s.status not in ('pending','disputed')) then raise exception 'This submission has already been reviewed.'; end if;
  insert into public.submission_reviews(submission_id,reviewer_id,decision,reason) values(sid,uid,decision,nullif(trim(reason),'')) returning id into review_id;
  if decision='flag' then
    insert into public.disputes(submission_id,raised_by,reason) values(sid,uid,trim(reason));
    update public.competition_submissions set status='disputed' where id=sid;
    for reviewer_id in select user_id from public.competition_roles where competition_id=cid and role='reviewer' and user_id<>uid and private.reviewer(cid,user_id,s.submitted_by) loop
      perform private.notify(reviewer_id,'review','A dispute needs review',c.name,cid,'dispute:'||review_id);
    end loop;
  elsif decision in ('approve','reject') then
    update public.competition_submissions set status=case when decision='approve' then 'accepted' else 'rejected' end,
      accepted_at=case when decision='approve' then now() else accepted_at end where id=sid;
    update public.disputes set status='resolved',resolution=coalesce(nullif(trim(review_submission.reason),''),'Evidence reviewed and entry accepted.'),resolved_by=uid,resolved_at=now()
      where submission_id=sid and status='open';
  end if;
  perform private.record_event(cid,uid,case when decision='approve' then 'earnings_accepted' else 'review_'||decision end,'submission',sid);
  perform private.notify(s.submitted_by,'review',case decision when 'approve' then 'Earnings approved' when 'reject' then 'Earnings rejected' when 'flag' then 'A submission was disputed' else 'More evidence requested' end,c.name,cid,'review:'||review_id);
end;
$$;
create function public.accepted_entries(cid uuid) returns table(id uuid,submitted_by uuid,title text,transaction_type text,amount_minor text,occurred_at timestamptz,category text)
language sql stable security definer set search_path='' as $$
  select s.id,s.submitted_by,s.shared_title,s.transaction_type_snapshot,s.converted_amount_minor::text,s.occurred_at_snapshot,s.category_snapshot
  from public.competition_submissions s join public.competitions c on c.id=s.competition_id join public.competition_rules r on r.competition_id=c.id and r.version=c.rule_version
  where c.id=cid and r.sharing_policy='details' and s.status='accepted' and private.member(cid,auth.uid()) order by s.occurred_at_snapshot desc limit 250;
$$;
