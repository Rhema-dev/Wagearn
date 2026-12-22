import { PageHeading } from '@/components/ui';
import { ChallengeWizard } from '@/components/challenge-wizard';
import { account } from '@/lib/supabase/server';
import { localInput } from '@/lib/dates';
import { requestTime } from '@/lib/data';
import { incomeCategories, type currencies } from '@/lib/finance';
import { handle } from '@/lib/form';

export default async function NewChallenge({
  searchParams,
}: {
  searchParams: Promise<{ format?: string; opponent?: string }>;
}) {
  const query = await searchParams;
  const duel = query.format === 'duel';
  const opponent = duel ? handle.safeParse(query.opponent).data : undefined;
  const destination = duel
    ? `/competitions/new?format=duel${opponent ? `&opponent=${encodeURIComponent(opponent)}` : ''}`
    : '/competitions/new';
  const { profile } = await account(destination);
  return (
    <>
      <PageHeading
        eyebrow="Challenges"
        title={duel ? 'Create a head-to-head' : 'Create a challenge'}
        description={
          opponent
            ? `Schedule a future start so @${opponent} has time to join after you send the invitation.`
            : 'Set the terms for a new round with your circle.'
        }
      />
      <ChallengeWizard
        opponent={opponent}
        defaults={{
          name: '',
          description: '',
          cover_path: '',
          competition_type: duel ? 'duel' : 'group',
          timezone: profile.timezone,
          starts_at: localInput(
            new Date(requestTime().getTime() + 86400000),
            profile.timezone,
          ),
          ends_at: '',
          duration: 'week',
          start_mode: 'scheduled',
          scoring_type: 'gross',
          target_amount: '',
          base_currency:
            profile.preferred_currency as (typeof currencies)[number],
          verification_mode: 'verified',
          grace_hours: 24,
          allowed_income_categories: incomeCategories
            .filter(
              (name) => !['Gifts', 'Allowances', 'Other income'].includes(name),
            )
            .map((name) => name.toLowerCase()),
          eligible_expense_categories: [],
          custom_rules: '',
          sharing_policy: 'aggregate',
          proof_required: true,
          refund_policy: true,
        }}
      />
    </>
  );
}
