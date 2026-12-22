import { rematchAction } from '@/app/actions';
import { localInput } from '@/lib/dates';
import { requestTime } from '@/lib/data';
import { ActionForm, Submit } from './forms';
import { Field } from './ui';

export function AccountRematch({ id, zone }: { id: string; zone: string }) {
  const now = requestTime().getTime();
  return (
    <section className="panel form-panel">
      <div className="panel-heading">
        <div>
          <h2>Start a rematch</h2>
          <p>
            Start a new round with these settings and fresh scores. Friends
            accept a new invitation.
          </p>
        </div>
      </div>
      <ActionForm action={rematchAction.bind(null, id, zone)}>
        <div className="form-grid">
          <Field label="Starts">
            <input
              name="starts"
              type="datetime-local"
              defaultValue={localInput(new Date(now + 86400000), zone)}
              required
            />
          </Field>
          <Field label="Ends">
            <input
              name="ends"
              type="datetime-local"
              defaultValue={localInput(new Date(now + 8 * 86400000), zone)}
              required
            />
          </Field>
        </div>
        <label className="check">
          <input name="people" type="checkbox" defaultChecked /> Invite previous
          participants
        </label>
        <Submit>Create rematch draft</Submit>
      </ActionForm>
    </section>
  );
}
