import { z } from 'zod';
import { currencies, kinds } from './finance';

export type ActionResult = { error?: string; message?: string; data?: string };
export type FormAction = (
  previous: ActionResult,
  form: FormData,
) => Promise<ActionResult>;
export const value = (form: FormData, key: string) =>
  String(form.get(key) ?? '').trim();
export const checked = (form: FormData, key: string) => form.get(key) === 'on';
export const uuid = z.uuid();
export const handle = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, 'Use 3–24 letters, numbers, or underscores.');
export const currency = z.enum(currencies);
export const timeZone = z
  .string()
  .min(1)
  .refine((zone) => {
    try {
      Intl.DateTimeFormat('en', { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  }, 'Use a valid IANA timezone.');
export const httpsUrl = z.union([
  z.literal(''),
  z.url({ protocol: /^https$/ }).max(500),
]);
export const profileSchema = z.object({
  username: handle,
  display_name: z.string().min(1).max(60),
  avatar_path: httpsUrl,
  preferred_currency: currency,
  timezone: timeZone,
});
export const transactionSchema = z.object({
  title: z.string().min(1).max(120),
  transaction_type: z.enum(kinds),
  currency,
  amount: z.string().min(1),
  occurred_at: z.string().min(1),
  timezone: timeZone,
  category: z.string().max(60),
  source: z.string().max(60),
  payment_method: z.string().max(80),
  private_notes: z.string().max(3000),
  transaction_reference: z.string().max(120),
});
export function customCategories(value?: string) {
  return (value ?? '')
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
}

export const competitionSchema = z
  .object({
    name: z.string().min(3).max(80),
    description: z.string().max(1000),
    cover_path: httpsUrl,
    competition_type: z.enum(['duel', 'group']),
    timezone: timeZone,
    starts_at: z.string().min(1),
    ends_at: z.string(),
    duration: z.enum([
      'day',
      'week',
      'month',
      'quarter',
      'half',
      'year',
      'custom',
    ]),
    start_mode: z.enum(['scheduled', 'immediate']),
    scoring_type: z.enum(['gross', 'net', 'target']),
    target_amount: z.string(),
    base_currency: currency,
    verification_mode: z.enum(['verified', 'trust']),
    grace_hours: z.coerce.number().int().min(0).max(336),
    allowed_income_categories: z.array(z.string().min(1).max(60)).max(40),
    eligible_expense_categories: z.array(z.string().min(1).max(60)).max(40),
    custom_income: z.string().max(2400).optional(),
    custom_expenses: z.string().max(2400).optional(),
    custom_rules: z.string().max(3000),
    sharing_policy: z.enum(['aggregate', 'details']),
    proof_required: z.boolean(),
    refund_policy: z.boolean(),
  })
  .superRefine((data, context) => {
    const income = [
      ...new Set([
        ...data.allowed_income_categories,
        ...customCategories(data.custom_income),
      ]),
    ];
    const expenses = [
      ...new Set([
        ...data.eligible_expense_categories,
        ...customCategories(data.custom_expenses),
      ]),
    ];
    if (!income.length)
      context.addIssue({
        code: 'custom',
        path: ['allowed_income_categories'],
        message: 'Choose at least one eligible income category.',
      });
    if (income.length > 40 || income.some((name) => name.length > 60))
      context.addIssue({
        code: 'custom',
        path: ['custom_income'],
        message:
          'Use up to 40 eligible income categories of at most 60 characters each.',
      });
    if (expenses.length > 40 || expenses.some((name) => name.length > 60))
      context.addIssue({
        code: 'custom',
        path: ['custom_expenses'],
        message:
          'Use up to 40 deductible categories of at most 60 characters each.',
      });
    if (data.duration === 'custom' && !data.ends_at)
      context.addIssue({
        code: 'custom',
        path: ['ends_at'],
        message: 'Enter an end date for the custom duration.',
      });
    if (data.scoring_type === 'target' && !data.target_amount)
      context.addIssue({
        code: 'custom',
        path: ['target_amount'],
        message: 'Enter a shared earnings target.',
      });
  });

export function formError(error: unknown): ActionResult {
  if (error instanceof z.ZodError)
    return { error: error.issues[0]?.message || 'Please check the form.' };
  if (error instanceof Error) return { error: error.message };
  return { error: 'Unable to complete the request. Try again.' };
}
