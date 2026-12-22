'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { account } from '@/lib/supabase/server';
import {
  checked,
  competitionSchema,
  customCategories,
  currency,
  formError,
  handle,
  timeZone,
  transactionSchema,
  type ActionResult,
  uuid,
  value,
} from '@/lib/form';
import { endOfRound, inZone } from '@/lib/dates';
import { toMinor } from '@/lib/finance';

export async function saveCompetition(
  cid: string | null,
  opponent: string | undefined,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account('/competitions/new');
  let id: string;
  let prefilledOpponent: string | undefined;
  try {
    const data = competitionSchema.parse({
      ...Object.fromEntries(form),
      allowed_income_categories: form.getAll('allowed_income_categories'),
      eligible_expense_categories: form.getAll('eligible_expense_categories'),
      proof_required: checked(form, 'proof_required'),
      refund_policy: checked(form, 'refund_policy'),
    });
    const starts_at =
      data.start_mode === 'immediate'
        ? new Date().toISOString()
        : inZone(data.starts_at, data.timezone);
    const ends_at =
      data.duration === 'custom'
        ? inZone(data.ends_at, data.timezone)
        : endOfRound(starts_at, data.duration, data.timezone);
    if (ends_at <= starts_at)
      throw new Error('The end must come after the start.');
    if (
      !cid &&
      data.start_mode === 'scheduled' &&
      new Date(starts_at).getTime() <= Date.now()
    )
      throw new Error('Choose a future start or select Start immediately.');
    if (!data.target_amount && data.scoring_type === 'target')
      throw new Error('Target completion requires a shared earnings target.');
    const result = await db.rpc('save_competition', {
      cid: cid ? uuid.parse(cid) : null,
      payload: {
        ...data,
        starts_at,
        ends_at,
        allowed_income_categories: [
          ...new Set([
            ...data.allowed_income_categories,
            ...customCategories(data.custom_income),
          ]),
        ],
        eligible_expense_categories: [
          ...new Set([
            ...data.eligible_expense_categories,
            ...customCategories(data.custom_expenses),
          ]),
        ],
        target_amount_minor: data.target_amount
          ? toMinor(data.target_amount, data.base_currency).toString()
          : null,
      },
    });
    if (result.error || !result.data)
      return { error: result.error?.message ?? 'Unable to save challenge.' };
    id = result.data;
    if (!cid && data.competition_type === 'duel')
      prefilledOpponent = handle.safeParse(opponent).data;
  } catch (error) {
    return formError(error);
  }
  if (value(form, 'intent') === 'publish') {
    const result = await db.rpc('publish_competition', { cid: id });
    if (result.error) redirect(`/competitions/${id}/settings?publish=retry`);
  }
  revalidatePath('/competitions');
  redirect(
    `/competitions/${id}/${cid ? 'rules' : 'participants'}${prefilledOpponent ? `?opponent=${encodeURIComponent(prefilledOpponent)}` : ''}`,
  );
}

export async function competitionAction(
  operation: string,
  cid: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account();
  if (!uuid.safeParse(cid).success)
    return { error: 'Competition unavailable.' };
  let result;
  switch (operation) {
    case 'publish':
      result = await db.rpc('publish_competition', { cid });
      break;
    case 'withdraw':
      result = await db.rpc('withdraw_competition', { cid });
      break;
    case 'cancel':
      result = await db.rpc('cancel_competition', {
        cid,
        reason: value(form, 'reason'),
      });
      break;
    case 'accept_rules':
      if (!checked(form, 'consent'))
        return {
          error: 'Confirm that you accept the rules and sharing terms.',
        };
      result = await db.rpc('accept_rules', {
        cid,
        version: Number(value(form, 'version')),
      });
      break;
    case 'report':
      result = await db.rpc('report_member', {
        cid,
        target: uuid.parse(value(form, 'target')),
        reason: value(form, 'reason'),
        block_user: checked(form, 'block'),
      });
      break;
    default:
      return { error: 'Action unavailable.' };
  }
  if (result.error) return { error: result.error.message };
  revalidatePath(`/competitions/${cid}`, 'layout');
  revalidatePath('/dashboard');
  return {
    message:
      operation === 'report' ? 'Report submitted.' : 'Challenge updated.',
  };
}

export async function inviteAction(
  cid: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account();
  try {
    const raw = value(form, 'username');
    const { data, error } = await db.rpc('create_invitation', {
      cid: uuid.parse(cid),
      handle: raw ? handle.parse(raw) : null,
      neutral: checked(form, 'neutral'),
    });
    if (error) return { error: error.message };
    revalidatePath(`/competitions/${cid}/participants`);
    return {
      message: raw
        ? 'Invitation sent to their Wagearn inbox.'
        : 'Invitation link created.',
      data: `${(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')}/invite/${data}`,
    };
  } catch (error) {
    return formError(error);
  }
}

export async function invitationDecision(
  id: string,
  decision: 'revoked' | 'declined',
): Promise<ActionResult> {
  const { db } = await account();
  const { error } = await db.rpc('invitation_decision', {
    invitation: id,
    decision,
  });
  if (error) return { error: error.message };
  revalidatePath('/competitions', 'layout');
  revalidatePath('/notifications');
  return {
    message:
      decision === 'revoked' ? 'Invitation revoked.' : 'Invitation declined.',
  };
}

export async function acceptInvitation(
  token: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account(`/invite/${encodeURIComponent(token)}`);
  if (!checked(form, 'consent'))
    return { error: 'Confirm that you accept the rules and sharing terms.' };
  const { data, error } = await db.rpc('accept_invitation', {
    token: uuid.safeParse(token).success ? null : token,
    invitation: uuid.safeParse(token).success ? token : null,
    version: Number(value(form, 'version')),
  });
  if (error || !data)
    return { error: error?.message ?? 'Invitation unavailable.' };
  revalidatePath('/competitions');
  redirect(`/competitions/${data}`);
}

export async function saveTransaction(
  tid: string | null,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account('/ledger/new');
  let id: string;
  try {
    const entry = transactionSchema.parse(Object.fromEntries(form));
    const result = await db.rpc('save_transaction', {
      tid: tid ? uuid.parse(tid) : null,
      payload: {
        ...entry,
        amount_minor: toMinor(entry.amount, entry.currency).toString(),
        occurred_at: inZone(entry.occurred_at, entry.timezone),
      },
    });
    if (result.error || !result.data)
      return { error: result.error?.message ?? 'Unable to save transaction.' };
    id = result.data;
  } catch (error) {
    return formError(error);
  }
  revalidatePath('/dashboard');
  redirect(`/ledger/${id}`);
}

export async function submitTransaction(
  cid: string,
  tid: string,
  replaces: string | null,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account();
  if (!checked(form, 'consent'))
    return { error: 'Confirm who can review the submission and its proof.' };
  const { error } = await db.rpc('submit_transaction', {
    cid,
    tid,
    replaces,
    payload: {
      share_title: checked(form, 'share_title'),
      conversion_rate: value(form, 'conversion_rate'),
      conversion_rate_source: value(form, 'conversion_rate_source'),
      conversion_rate_date: value(form, 'conversion_rate_date'),
    },
  });
  if (error) return { error: error.message };
  revalidatePath(`/ledger/${tid}`);
  revalidatePath(`/competitions/${cid}`, 'layout');
  return {
    message: replaces ? 'Correction submitted for review.' : 'Entry submitted.',
  };
}

export async function reviewAction(
  sid: string,
  cid: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account();
  const choice = z
    .enum(['approve', 'reject', 'request', 'flag'])
    .safeParse(value(form, 'decision'));
  if (!choice.success) return { error: 'Choose a review action.' };
  const { error } = await db.rpc('review_submission', {
    sid,
    decision: choice.data,
    reason: value(form, 'reason') || null,
  });
  if (error) return { error: error.message };
  revalidatePath(`/competitions/${cid}`, 'layout');
  return { message: 'Review recorded.' };
}

export async function rematchAction(
  cid: string,
  zone: string,
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account();
  let id: string;
  try {
    const { data, error } = await db.rpc('create_rematch', {
      cid,
      starts: inZone(value(form, 'starts'), zone),
      ends: inZone(value(form, 'ends'), zone),
      notify_previous: checked(form, 'people'),
    });
    if (error || !data)
      return { error: error?.message ?? 'Unable to create rematch.' };
    id = data;
  } catch (error) {
    return formError(error);
  }
  revalidatePath('/competitions');
  redirect(`/competitions/${id}/settings`);
}

export async function markRead(nid: string | null) {
  const { db } = await account();
  await db.rpc('mark_notifications', { nid });
  revalidatePath('/notifications');
}

export async function preferenceAction(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account();
  for (const kind of [
    'invitations',
    'review',
    'competition',
    'rank',
    'goals',
  ]) {
    const { error } = await db.rpc('set_notification_preference', {
      kind,
      is_enabled: checked(form, kind),
    });
    if (error) return { error: error.message };
  }
  revalidatePath('/settings/notifications');
  return { message: 'Preferences saved.' };
}

export async function goalAction(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db, profile } = await account();
  try {
    const selected = currency.parse(value(form, 'currency'));
    const zone = timeZone.parse(profile.timezone);
    const { error } = await db.rpc('save_goal', {
      payload: {
        title: value(form, 'title'),
        currency: selected,
        target_amount_minor: toMinor(
          value(form, 'amount'),
          selected,
        ).toString(),
        starts_at: inZone(`${value(form, 'starts')}T00:00`, zone),
        ends_at: inZone(`${value(form, 'ends')}T00:00`, zone),
      },
    });
    if (error) return { error: error.message };
    revalidatePath('/analytics');
    return { message: 'Goal saved.' };
  } catch (error) {
    return formError(error);
  }
}

export async function deletionAction(
  _: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const { db } = await account();
  if (value(form, 'confirmation') !== 'DELETE')
    return { error: 'Enter DELETE to submit the request.' };
  const { error } = await db.rpc('request_account_deletion');
  if (error) return { error: error.message };
  revalidatePath('/settings/privacy');
  return { message: 'Deletion request received.' };
}

export async function changeTheme(form: FormData) {
  const mode = value(form, 'theme') === 'dark' ? 'dark' : 'light';
  (await cookies()).set('wg-theme', mode, {
    sameSite: 'lax',
    maxAge: 31536000,
    path: '/',
  });
  revalidatePath('/', 'layout');
}
