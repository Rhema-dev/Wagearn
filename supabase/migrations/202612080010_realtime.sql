do $$ begin
  if to_regclass('realtime.messages') is not null then
    execute $policy$
      create policy wagearn_realtime_member on realtime.messages for select to authenticated using (
        case when realtime.topic() ~ '^wagearn-activity-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
          then private.member(substring(realtime.topic() from 18)::uuid,(select auth.uid())) else false end
      )
    $policy$;
    execute $policy$
      create policy wagearn_realtime_restriction on realtime.messages as restrictive for select to anon,authenticated using (
        case when realtime.topic() ~ '^wagearn-activity-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
          then private.member(substring(realtime.topic() from 18)::uuid,(select auth.uid())) else realtime.topic() not like 'wagearn-activity-%' end
      )
    $policy$;
    grant execute on function private.member(uuid,uuid) to anon;
  end if;
end $$;
