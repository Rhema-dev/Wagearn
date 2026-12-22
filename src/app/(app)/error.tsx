'use client';

import { Button } from '@/components/ui';

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <section className="panel empty">
      <h2>We couldn’t load this page.</h2>
      <p>Try again to reconnect to your workspace.</p>
      <Button onClick={reset}>Try again</Button>
    </section>
  );
}
