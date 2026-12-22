create table public.proof_uploads (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles,
  transaction_id uuid not null references public.transactions, file_name text not null,
  mime_type text not null check(mime_type in ('image/png','image/jpeg','image/webp','application/pdf')),
  file_size int not null check(file_size between 1 and 10485760), created_at timestamptz not null default now()
);
alter table public.proof_uploads enable row level security;
revoke all on public.proof_uploads from anon,authenticated;
grant select,delete on public.proof_uploads to service_role;
grant select on public.payment_proofs to service_role;

create function public.begin_proof_upload(uid uuid, tid uuid, filename text, mime text, bytes int) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  perform private.limit_action(uid,'upload_ticket',40);
  perform 1 from public.transactions t join public.profiles p on p.id=t.user_id where t.id=tid and t.user_id=uid and p.disabled_at is null for update of t;
  if not found then raise exception 'Transaction unavailable.'; end if;
  if (select count(*) from public.payment_proofs where transaction_id=tid)>=5 then raise exception 'A transaction can have up to five files.'; end if;
  insert into public.proof_uploads(user_id,transaction_id,file_name,mime_type,file_size) values(uid,tid,left(filename,120),mime,bytes) returning id into result;
  return result;
end;
$$;
revoke execute on function public.begin_proof_upload(uuid,uuid,text,text,int) from public,anon,authenticated;
grant execute on function public.begin_proof_upload(uuid,uuid,text,text,int) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('proof-quarantine','proof-quarantine',false,10485760,array['image/png','image/jpeg','image/webp','application/pdf']) on conflict(id) do nothing;
create policy protect_wagearn_quarantine on storage.objects as restrictive for all to anon,authenticated
using(bucket_id <> 'proof-quarantine') with check(bucket_id <> 'proof-quarantine');
