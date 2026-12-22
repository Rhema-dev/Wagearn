import { account } from '@/lib/supabase/server';
import { PageHeading } from '@/components/ui';
import { TransactionForm } from '@/components/transaction';

export default async function LedgerNew() {
  const { profile } = await account('/ledger/new');
  return (
    <>
      <PageHeading
        eyebrow="PERSONAL LEDGER"
        title="Log earnings"
        description="Record the transaction once, then attach evidence or submit it to your challenges."
      />
      <section className="panel form-panel">
        <TransactionForm
          zone={profile.timezone}
          currency={profile.preferred_currency}
        />
      </section>
    </>
  );
}
