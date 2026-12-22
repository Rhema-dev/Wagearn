create table private.milestones (
  competition_id uuid not null references public.competitions, user_id uuid not null references public.profiles,
  milestone text not null, reached_at timestamptz not null default now(), primary key(competition_id,user_id,milestone)
);
create function private.check_competition_milestones() returns trigger language plpgsql security definer set search_path='' as $$
declare c public.competitions; score bigint; gross bigint; scale int; key text; label text; threshold int;
begin
  if new.status<>'accepted' or (tg_op='UPDATE' and old.status='accepted') then return new; end if;
  select * into c from public.competitions where id=new.competition_id;
  select r.score,r.gross into score,gross from private.ranks(c.id) r where r.user_id=new.submitted_by;
  select precision into scale from public.currencies where code=c.base_currency;
  for key,label in
    select candidate.key,candidate.label from (values
      ('first','First accepted earnings',gross>0),
      ('100','First 100 '||c.base_currency,gross>=100*power(10::numeric,scale)),
      ('1000','First 1,000 '||c.base_currency,gross>=1000*power(10::numeric,scale)),
      ('10000','First 10,000 '||c.base_currency,gross>=10000*power(10::numeric,scale))
    ) candidate(key,label,reached) where candidate.reached
  loop
    insert into private.milestones(competition_id,user_id,milestone) values(c.id,new.submitted_by,key) on conflict do nothing;
    if found then
      perform private.notify(new.submitted_by,'goals',label,c.name,c.id,'milestone:'||c.id||':'||key);
      perform private.record_event(c.id,new.submitted_by,'milestone_achieved','competition',c.id);
    end if;
  end loop;
  if c.target_amount_minor is not null then
    foreach threshold in array array[25,50,75,100] loop
      if score::numeric*100 >= c.target_amount_minor::numeric*threshold then
        key:='target-'||threshold;
        insert into private.milestones(competition_id,user_id,milestone) values(c.id,new.submitted_by,key) on conflict do nothing;
        if found then
          perform private.notify(new.submitted_by,'goals',threshold||'% of your target reached',c.name,c.id,'milestone:'||c.id||':'||key);
          perform private.record_event(c.id,new.submitted_by,case when threshold=100 then 'goal_reached' else 'milestone_achieved' end,'competition',c.id);
        end if;
      end if;
    end loop;
  end if;
  return new;
end;
$$;
create trigger competition_milestones after insert or update of status on public.competition_submissions for each row execute function private.check_competition_milestones();
revoke execute on function private.check_competition_milestones() from public,anon,authenticated;
