import Link from 'next/link';
import { Bell, Check } from 'lucide-react';
import { markRead } from '@/app/actions';
import { account } from '@/lib/supabase/server';
import { dateLabel } from '@/lib/dates';
import { Button, Empty, PageHeading } from '@/components/ui';

export default async function Notifications() {
  const { db, profile } = await account('/notifications');
  const { data } = await db
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  return (
    <>
      <PageHeading
        eyebrow="YOUR WORKSPACE"
        title="Notifications"
        description="Invitations, peer reviews, and updates from your challenges."
        action={
          <form action={markRead.bind(null, null)}>
            <Button type="submit" variant="secondary">
              <Check size={17} /> Mark all as read
            </Button>
          </form>
        }
      />
      <section className="panel">
        {data?.length ? (
          <ul className="activity-rows notification-list">
            {data.map((n) => {
              const href = !n.related_entity_id
                ? null
                : n.deduplication_key.startsWith('invitation:')
                  ? `/invite/${n.related_entity_id}`
                  : n.deduplication_key.startsWith('wrapped:')
                    ? `/competitions/${n.related_entity_id}/wrapped`
                    : n.type === 'review'
                      ? `/competitions/${n.related_entity_id}/verification`
                      : `/competitions/${n.related_entity_id}`;
              return (
                <li key={n.id} className={n.read_at ? '' : 'unread'}>
                  <span className="inbox-icon">
                    <Bell size={17} />
                  </span>
                  <div>
                    <strong>
                      {href ? (
                        <Link className="table-link" href={href}>
                          {n.title}
                        </Link>
                      ) : (
                        n.title
                      )}
                    </strong>
                    <small>
                      {n.body} · {dateLabel(n.created_at, profile.timezone)}
                    </small>
                  </div>
                  {!n.read_at && (
                    <form action={markRead.bind(null, n.id)}>
                      <Button
                        type="submit"
                        size="small"
                        variant="ghost"
                        aria-label={`Mark ${n.title} as read`}
                      >
                        <Check size={17} />
                      </Button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty title="No notifications yet">
            Updates from your challenges will appear here.
          </Empty>
        )}
      </section>
    </>
  );
}
