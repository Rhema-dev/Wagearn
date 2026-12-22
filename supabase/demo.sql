-- Fictional fixtures. Run manually against a disposable local Supabase stack.
-- These profiles have no email, password or identity and cannot sign in.
do $$
declare token text; uid uuid; cid uuid; past uuid; loop_pos int; actor_index int; entry_index int; tid uuid; sid uuid; snapshot_at timestamptz;
  names text[] := array['Alex Morgan','Sam Rivera','Jordan Lee','Taylor Okafor','Casey Adams','Drew Park'];
  handles text[] := array['demo_alex','demo_sam','demo_jordan','demo_taylor','demo_casey','demo_drew'];
  titles text[] := array['Design retainer','Website project','Design toolkit','Consulting session','Editing milestone','Logo commission'];
  users uuid[] := array['d0000000-0000-4000-8000-000000000001'::uuid,'d0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000005','d0000000-0000-4000-8000-000000000006'];
  rounds uuid[] := array['d1000000-0000-4000-8000-000000000001'::uuid,'d1000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000003'];
  local_now timestamptz := now(); started timestamptz; ended timestamptz; happened timestamptz; amount bigint; category uuid;
begin
  if exists(select 1 from public.competitions where id=rounds[1]) then return; end if;
  for actor_index in 1..6 loop
    insert into auth.users(id) values(users[actor_index]) on conflict(id) do nothing;
    insert into public.profiles(id,username,display_name,onboarding_completed) values(users[actor_index],handles[actor_index],names[actor_index],true);
  end loop;
  for loop_pos in 1..3 loop
    cid:=rounds[loop_pos];
    started:=local_now+case loop_pos when 1 then interval '-60 days' when 2 then interval '-42 days' else interval '7 days' end;
    ended:=started+case loop_pos when 1 then interval '1 year' when 2 then interval '14 days' else interval '7 days' end;
    insert into public.competitions(id,created_by,name,description,competition_type,status,base_currency,timezone,starts_at,ends_at,submission_deadline,review_deadline,scoring_type,target_amount_minor,verification_mode,participant_limit,rules_locked_at)
    values(cid,users[1],case loop_pos when 1 then '[Demo] Annual Side Hustle League' when 2 then '[Demo] Spring Freelance Round' else '[Demo] Weekend Earners Club' end,
      'Fictional development data. Every entry and participant is synthetic.','group',case when loop_pos=3 then 'scheduled' else 'active' end,'USD','UTC',started,ended,ended+interval '1 day',ended+interval '2 days','gross',1000000,'verified',250,case when loop_pos<>3 then started end);
    insert into public.competition_rules(competition_id,version,allowed_income_categories,eligible_expense_categories,proof_required,refund_policy,sharing_policy,custom_rules)
    values(cid,1,array['freelance','commission','digital products'],array[]::text[],false,true,'aggregate','Demonstration challenge. No real payment information.');
    for actor_index in 1..case when loop_pos=3 then 4 else 6 end loop
      uid:=users[actor_index];
      insert into public.competition_members(competition_id,user_id,membership_status,accepted_rule_version) values(cid,uid,'joined',1);
      insert into public.competition_roles values(cid,uid,'participant'),(cid,uid,'reviewer');
      if actor_index=1 then insert into public.competition_roles values(cid,uid,'organizer'); end if;
      continue when loop_pos=3;
      for entry_index in 1..3 loop
        amount:=36000+(39-actor_index*4+entry_index*3)*1000+loop_pos*500;
        happened:=started+make_interval(days=>entry_index*3+actor_index%3);
        select id into category from public.income_categories where user_id is null and name=case entry_index when 1 then 'Freelance' when 2 then 'Commission' else 'Digital products' end;
        insert into public.transactions(user_id,transaction_type,title,amount_minor,currency,category_id,occurred_at)
        values(uid,'income','[Demo] '||titles[(actor_index+entry_index-2)%6+1],amount,'USD',category,happened) returning id into tid;
        insert into public.competition_submissions(competition_id,transaction_id,submitted_by,version,original_amount_minor,original_currency,conversion_rate,converted_amount_minor,contribution_amount_minor,transaction_type_snapshot,category_snapshot,occurred_at_snapshot,status,submitted_at,accepted_at)
        values(cid,tid,uid,1,amount,'USD',1,amount,amount,'income',case entry_index when 1 then 'freelance' when 2 then 'commission' else 'digital products' end,happened,
          case when loop_pos=1 and entry_index=3 and actor_index=4 then 'disputed' when loop_pos=1 and entry_index=3 and actor_index in (2,3) then 'pending' else 'accepted' end,happened+interval '1 hour',happened+interval '2 hours') returning id into sid;
        if loop_pos=1 and entry_index=3 and actor_index=4 then
          insert into public.disputes(submission_id,raised_by,reason) values(sid,users[1],'[Demo] Confirm the payment date against the expected round window.');
        elsif not (loop_pos=1 and entry_index=3 and actor_index in (2,3)) then
          insert into public.submission_reviews(submission_id,reviewer_id,decision,created_at) values(sid,users[actor_index%6+1],'approve',happened+interval '2 hours');
        end if;
      end loop;
    end loop;
    if loop_pos<>3 then
      for entry_index in 1..4 loop
        snapshot_at:=started+make_interval(days=>entry_index*3);
        insert into public.leaderboard_snapshots(competition_id,user_id,score_amount_minor,gross_amount_minor,expense_amount_minor,rank,snapshot_at,is_final)
          select cid,r.user_id,r.score,r.gross,r.expenses,r.rank,snapshot_at,false from private.ranks(cid,null,snapshot_at) r;
      end loop;
    end if;
  end loop;
  perform private.finalize_competition(rounds[2]);
  perform private.notify(users[1],'review','[Demo] An entry is ready to review','Annual Side Hustle League',rounds[1],'seed-review');
  perform set_config('request.jwt.claim.sub',users[1]::text,true);
  token:=public.create_invitation(rounds[3],handles[5],false);
end $$;
