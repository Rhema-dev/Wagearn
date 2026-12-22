import Link from 'next/link';
import { Brand, Button } from '@/components/ui';

export default function NotFound() {
  return (
    <main className="site-wrap legal">
      <Brand />
      <h1>Page unavailable.</h1>
      <p>
        The page may have moved, expired, or be limited to challenge members.
      </p>
      <Button asChild>
        <Link href="/">Back to Wagearn</Link>
      </Button>
    </main>
  );
}
