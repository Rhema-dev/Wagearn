import { dateLabel } from '@/lib/dates';
import { money, scoringLabels } from '@/lib/finance';

export type RulesData = {
  version: number;
  allowed_income_categories: string[];
  eligible_expense_categories: string[];
  proof_required: boolean;
  refund_policy: boolean;
  sharing_policy: string;
  custom_rules: string;
};
export type RuleCompetition = {
  name: string;
  description: string;
  scoring_type: string;
  starts_at: string;
  ends_at: string;
  timezone: string;
  base_currency: string;
  verification_mode: string;
  target_amount_minor?: number | string | null;
  competition_type: string;
  submission_deadline: string;
  review_deadline: string;
};

export function Rules({
  rules,
  competition: c,
}: {
  rules: RulesData;
  competition: RuleCompetition;
}) {
  return (
    <dl className="summary-list">
      <div>
        <dt>Format</dt>
        <dd>
          {c.competition_type === 'duel' ? 'Head-to-head' : 'Free-for-all'} ·
          Rules version {rules.version}
        </dd>
      </div>
      <div>
        <dt>Challenge window</dt>
        <dd>
          {dateLabel(c.starts_at, c.timezone)} to{' '}
          {dateLabel(c.ends_at, c.timezone)} · {c.timezone}
        </dd>
      </div>
      <div>
        <dt>Deadlines</dt>
        <dd>
          Submit by {dateLabel(c.submission_deadline, c.timezone)}. Final review
          ends {dateLabel(c.review_deadline, c.timezone)}.
        </dd>
      </div>
      <div>
        <dt>Scoring</dt>
        <dd>
          {scoringLabels[c.scoring_type]} · {c.base_currency}
          {c.target_amount_minor != null &&
            ` · ${money(c.target_amount_minor, c.base_currency)} target`}
        </dd>
      </div>
      <div>
        <dt>Eligible income</dt>
        <dd>
          {rules.allowed_income_categories.join(', ')}. Income must have been
          received during the challenge.
        </dd>
      </div>
      <div>
        <dt>Deductions</dt>
        <dd>
          {rules.eligible_expense_categories.length
            ? rules.eligible_expense_categories.join(', ')
            : 'No deductible expense categories'}{' '}
          ·{' '}
          {rules.refund_policy
            ? 'Eligible refunds reduce scores'
            : 'Refunds excluded'}
        </dd>
      </div>
      <div>
        <dt>Excluded entries</dt>
        <dd>
          Loans, own-account transfers, existing savings, and unpaid invoices.
        </dd>
      </div>
      <div>
        <dt>Verification</dt>
        <dd>
          {c.verification_mode === 'verified'
            ? 'Independent peer approval required'
            : 'Trust mode with peer challenges'}{' '}
          · {rules.proof_required ? 'Proof required' : 'Proof optional'}.
          Foreign conversion rates and sources require review.
        </dd>
      </div>
      <div>
        <dt>Privacy</dt>
        <dd>
          {rules.sharing_policy === 'aggregate'
            ? 'Members see rankings and aggregate earnings.'
            : 'Members also see permitted details for accepted entries.'}{' '}
          Designated peer reviewers can see the proof you submit.
        </dd>
      </div>
      {rules.custom_rules && (
        <div>
          <dt>Additional rules</dt>
          <dd className="preserve-lines">{rules.custom_rules}</dd>
        </div>
      )}
    </dl>
  );
}
