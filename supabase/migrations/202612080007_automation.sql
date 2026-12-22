do $$ begin
  if exists(select 1 from pg_available_extensions where name='pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('wagearn-lifecycle','* * * * *','select private.process_competition_lifecycle()');
  end if;
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.activities;
  end if;
end $$;
