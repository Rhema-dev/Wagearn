create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public;

create table public.currencies (code text primary key, precision smallint not null check (precision between 0 and 4));
insert into public.currencies values ('USD',2),('NGN',2),('GBP',2),('EUR',2),('CAD',2),('AUD',2),('ZAR',2),('GHS',2),('KES',2),('JPY',0),('INR',2),('CHF',2),('NZD',2),('CNY',2),('BRL',2),('MXN',2),('AED',2),('SGD',2),('UGX',0),('XOF',0),('KWD',3),('BHD',3),('CLP',0),('KRW',0);

create table public.profiles (
  id uuid primary key references auth.users(id), username text unique check(username ~ '^[a-z0-9_]{3,24}$'),
  display_name text check(length(display_name) between 1 and 60), avatar_path text,
  preferred_currency text not null default 'USD' references public.currencies, timezone text not null default 'UTC',
  onboarding_completed boolean not null default false, disabled_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.competitions (
  id uuid primary key default gen_random_uuid(), created_by uuid not null references public.profiles,
  name text not null check(length(name) between 3 and 80), description text not null default '' check(length(description)<=1000),
  cover_path text, competition_type text not null check(competition_type in ('duel','group')),
  status text not null default 'draft' check(status in ('draft','scheduled','active','under_review','completed','cancelled')),
  base_currency text not null references public.currencies, timezone text not null,
  starts_at timestamptz not null, ends_at timestamptz not null, submission_deadline timestamptz not null, review_deadline timestamptz not null,
  scoring_type text not null check(scoring_type in ('gross','net','target')),
  target_amount_minor bigint check(target_amount_minor between 1 and 999999999999),
  verification_mode text not null default 'verified' check(verification_mode in ('trust','verified')),
  participant_limit integer not null check(participant_limit between 2 and 10000),
  rule_version integer not null default 1, rules_locked_at timestamptz, completed_at timestamptz, cancellation_reason text,
  created_at timestamptz not null default now(), check(starts_at < ends_at and ends_at <= submission_deadline and submission_deadline < review_deadline),
  check(scoring_type <> 'target' or target_amount_minor is not null)
);
create table public.competition_rules (
  id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.competitions,
  version integer not null, allowed_income_categories text[] not null, eligible_expense_categories text[] not null,
  excluded_transaction_types text[] not null default array['personal_expense','transfer','other'], proof_required boolean not null,
  refund_policy boolean not null, sharing_policy text not null check(sharing_policy in ('aggregate','details')),
  custom_rules text not null default '' check(length(custom_rules)<=3000), created_at timestamptz not null default now(), unique(competition_id,version),
  check(cardinality(allowed_income_categories) between 1 and 40 and cardinality(eligible_expense_categories)<=40)
);
create table public.competition_members (
  id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.competitions,
  user_id uuid not null references public.profiles, membership_status text not null check(membership_status in ('joined','withdrawn','referee')),
  accepted_rule_version int not null, accepted_at timestamptz not null default now(), joined_at timestamptz not null default now(),
  withdrawn_at timestamptz, unique(competition_id,user_id)
);
create table public.competition_roles (
  competition_id uuid not null, user_id uuid not null,
  role text not null check(role in ('organizer','reviewer','participant')),
  primary key(competition_id,user_id,role), foreign key(competition_id,user_id) references public.competition_members(competition_id,user_id)
);
create table public.invitations (
  id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.competitions,
  created_by uuid not null references public.profiles, invited_user_id uuid references public.profiles, token_hash bytea not null unique,
  referee boolean not null default false, status text not null default 'open' check(status in ('open','revoked','expired','declined')),
  expires_at timestamptz not null, max_uses int not null check(max_uses>0), use_count int not null default 0,
  created_at timestamptz not null default now(), check(use_count between 0 and max_uses)
);
create table public.invitation_redemptions (
  invitation_id uuid not null references public.invitations, user_id uuid not null references public.profiles,
  redeemed_at timestamptz not null default now(), primary key(invitation_id,user_id)
);
create table public.income_categories (
  id uuid primary key default gen_random_uuid(), user_id uuid references public.profiles,
  name text not null check(length(name) between 1 and 60), type text not null check(type in ('income','business_expense')),
  created_at timestamptz not null default now()
);
create unique index category_name on public.income_categories(user_id,type,lower(name)) nulls not distinct;
insert into public.income_categories(name,type) values ('Freelance','income'),('Salary','income'),('Business','income'),('Commission','income'),('Royalty','income'),('Rent','income'),('Investment income','income'),('Passive income','income'),('Gifts','income'),('Allowances','income'),('Digital products','income'),('Other income','income'),('Equipment','business_expense'),('Software','business_expense'),('Marketing','business_expense'),('Travel','business_expense'),('Services','business_expense');
create table public.income_sources (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles,
  name text not null check(length(name) between 1 and 60), created_at timestamptz not null default now(), unique(user_id,name)
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles,
  transaction_type text not null check(transaction_type in ('income','business_expense','refund','personal_expense','transfer','other')),
  title text not null check(length(title) between 1 and 120), amount_minor bigint not null check(amount_minor between 1 and 999999999999),
  currency text not null references public.currencies, category_id uuid references public.income_categories,
  source_id uuid references public.income_sources, occurred_at timestamptz not null, payment_method text check(length(payment_method)<=80),
  private_notes text check(length(private_notes)<=3000), transaction_reference text check(length(transaction_reference)<=120),
  related_transaction_id uuid references public.transactions, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.competition_submissions (
  id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.competitions,
  transaction_id uuid not null references public.transactions, submitted_by uuid not null references public.profiles, version int not null,
  original_amount_minor bigint not null, original_currency text not null references public.currencies,
  conversion_rate numeric(30,12) not null check(conversion_rate>0), conversion_rate_source text, conversion_rate_date date,
  converted_amount_minor bigint not null check(converted_amount_minor between 1 and 999999999999),
  contribution_amount_minor bigint not null, transaction_type_snapshot text not null, category_snapshot text,
  occurred_at_snapshot timestamptz not null, shared_title text,
  status text not null check(status in ('draft','pending','accepted','rejected','disputed','withdrawn','reversed')),
  submitted_at timestamptz not null default now(), accepted_at timestamptz, supersedes_submission_id uuid references public.competition_submissions,
  unique(competition_id,transaction_id,version)
);
create unique index one_current_submission on public.competition_submissions(competition_id,transaction_id) where status in ('pending','accepted','disputed');
create table public.payment_proofs (
  id uuid primary key default gen_random_uuid(), transaction_id uuid not null references public.transactions,
  uploaded_by uuid not null references public.profiles, storage_path text not null unique, file_name text not null,
  mime_type text not null check(mime_type in ('image/png','image/jpeg','image/webp','application/pdf')),
  file_size int not null check(file_size between 1 and 10485760), file_hash text not null check(file_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(), unique(transaction_id,file_hash)
);
create table public.submission_proofs (
  submission_id uuid not null references public.competition_submissions, proof_id uuid not null references public.payment_proofs,
  primary key(submission_id,proof_id)
);
create table public.submission_reviews (
  id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.competition_submissions,
  reviewer_id uuid not null references public.profiles,
  decision text not null check(decision in ('approve','reject','request','flag')), reason text check(length(reason)<=1000),
  created_at timestamptz not null default now()
);
create table public.disputes (
  id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.competition_submissions,
  raised_by uuid not null references public.profiles, reason text not null check(length(reason) between 3 and 1000),
  status text not null default 'open' check(status in ('open','resolved')),
  resolution text, resolved_by uuid references public.profiles, resolved_at timestamptz, created_at timestamptz not null default now()
);
create unique index one_open_dispute on public.disputes(submission_id) where status='open';
create table public.financial_goals (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles,
  competition_id uuid references public.competitions, title text not null check(length(title) between 1 and 120),
  target_amount_minor bigint not null check(target_amount_minor between 1 and 999999999999), currency text not null references public.currencies,
  starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at)
);
create table public.leaderboard_snapshots (
  id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.competitions,
  user_id uuid not null references public.profiles, score_amount_minor bigint not null,
  gross_amount_minor bigint not null, expense_amount_minor bigint not null, rank int, snapshot_at timestamptz not null,
  is_final boolean not null default false, unique(competition_id,user_id,snapshot_at,is_final)
);
create unique index one_final_rank on public.leaderboard_snapshots(competition_id,user_id) where is_final;
create table public.wrapped_reports (
  id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.competitions,
  user_id uuid references public.profiles, report_type text not null check(report_type in ('personal','competition')),
  statistics_json jsonb not null, calculation_version int not null default 1, generated_at timestamptz not null default now(),
  unique nulls not distinct(competition_id,user_id,report_type)
);
create table public.activities (
  id uuid primary key default gen_random_uuid(), competition_id uuid not null references public.competitions,
  actor_id uuid references public.profiles, activity_type text not null, safe_metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles,
  type text not null, title text not null, body text not null, related_entity_id uuid,
  deduplication_key text not null, read_at timestamptz, created_at timestamptz not null default now(), unique(user_id,deduplication_key)
);
create table public.notification_preferences (
  user_id uuid not null references public.profiles, preference_key text not null check(preference_key in ('invitations','review','competition','rank','goals')),
  enabled boolean not null, primary key(user_id,preference_key)
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(), competition_id uuid references public.competitions,
  actor_id uuid references public.profiles, action text not null, entity_type text not null, entity_id uuid not null,
  safe_change_metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
create table public.user_reports (
  id uuid primary key default gen_random_uuid(), reporter_id uuid not null references public.profiles,
  reported_user_id uuid not null references public.profiles, competition_id uuid not null references public.competitions,
  reason text not null check(length(reason) between 3 and 1000), created_at timestamptz not null default now()
);
create table public.user_blocks (
  user_id uuid not null references public.profiles, blocked_user_id uuid not null references public.profiles,
  primary key(user_id,blocked_user_id), check(user_id<>blocked_user_id)
);
create table public.deletion_requests (
  user_id uuid primary key references public.profiles, requested_at timestamptz not null default now()
);
create table private.configuration (singleton boolean primary key default true check(singleton), group_limit int not null default 250 check(group_limit between 2 and 10000), retention_days int not null default 90 check(retention_days between 1 and 3650));
insert into private.configuration default values;
create table private.rate_windows (user_id uuid not null, operation text not null, window_at timestamptz not null, hits integer not null, primary key(user_id,operation,window_at));
create index membership_by_user on public.competition_members(user_id,competition_id);
create index transaction_by_owner on public.transactions(user_id,occurred_at desc);
create index submissions_rank on public.competition_submissions(competition_id,status,occurred_at_snapshot);
create index proof_by_transaction on public.payment_proofs(transaction_id);
create index inbox_by_user on public.notifications(user_id,created_at desc);
create index cycle_by_status on public.competitions(status,starts_at,ends_at,review_deadline);
create index snapshot_by_competition on public.leaderboard_snapshots(competition_id,snapshot_at desc);
