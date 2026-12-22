import assert from 'node:assert/strict';
import { migrationDatabase } from './database.mjs';

const db = await migrationDatabase();
const alice = '00000000-0000-4000-8000-000000000001';
const bob = '00000000-0000-4000-8000-000000000002';
const carol = '00000000-0000-4000-8000-000000000003';
const dave = '00000000-0000-4000-8000-000000000004';
const proof = '00000000-0000-4000-8000-000000000005';
const json = JSON.stringify;
const q = (query, ...args) => db.query(query, args);
const rows = async (query, ...args) => (await q(query, ...args)).rows;
async function actor(id, role = 'authenticated') {
  await db.exec('reset role');
  await q("select set_config('request.jwt.claim.sub',$1,false)", id ?? '');
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}
const scalar = async (query, ...args) =>
  Object.values((await rows(query, ...args))[0] ?? {})[0];
const throws = (query, match, ...args) =>
  assert.rejects(q(query, ...args), match);
const log = (label) => process.stdout.write(`✓ ${label}\n`);
const now = Date.now();
const iso = (hours) => new Date(now + hours * 3600000).toISOString();
const ruleSet = {
  name: 'Fictional test round',
  description: 'Local test only',
  competition_type: 'group',
  base_currency: 'USD',
  timezone: 'UTC',
  starts_at: iso(1),
  ends_at: iso(24),
  grace_hours: 24,
  scoring_type: 'net',
  target_amount_minor: '10000',
  verification_mode: 'verified',
  allowed_income_categories: ['freelance'],
  eligible_expense_categories: ['software'],
  proof_required: false,
  refund_policy: true,
  sharing_policy: 'aggregate',
};
const tx = (title, kind, amount, occurred = iso(-1), currency = 'USD') => ({
  title,
  transaction_type: kind,
  amount_minor: amount,
  currency,
  category: kind === 'business_expense' ? 'Software' : 'Freelance',
  occurred_at: occurred,
  private_notes: 'Private test notes',
  source: 'Private test source',
});
const newRound = async (rules) =>
  scalar('select public.save_competition($1::jsonb)', json(rules));
const save = async (data) =>
  scalar('select public.save_transaction($1::jsonb)', json(data));
const submit = async (cid, tid, data = {}, prior = null) =>
  scalar(
    'select public.submit_transaction($1,$2,$3::jsonb,$4)',
    cid,
    tid,
    json(data),
    prior,
  );
const score = async (cid) =>
  rows('select * from public.get_leaderboard($1)', cid);

try {
  for (const [id, username] of [
    [alice, 'alice'],
    [bob, 'bob'],
    [carol, 'carol'],
    [dave, 'dave'],
  ]) {
    await actor(null, 'postgres');
    await q('insert into auth.users(id) values($1)', id);
    await actor(id);
    await q(
      'select public.save_profile($1::jsonb)',
      json({
        username,
        display_name: username,
        preferred_currency: 'USD',
        timezone: 'UTC',
      }),
    );
  }
  await actor(dave);
  await throws(
    'select public.save_profile($1::jsonb)',
    /unique constraint/i,
    json({
      username: 'ALICE',
      display_name: 'Dave',
      preferred_currency: 'USD',
      timezone: 'UTC',
    }),
  );
  await actor(alice);
  const cid = await newRound(ruleSet);
  const second = await newRound({
    ...ruleSet,
    name: 'Target test',
    scoring_type: 'target',
    verification_mode: 'trust',
  });
  const token = await scalar('select public.create_invitation($1)', cid);
  const referee = await scalar(
    'select public.create_invitation($1,$2,true)',
    cid,
    'carol',
  );
  const revoked = await scalar('select public.create_invitation($1)', cid);
  const revokedId = await scalar(
    "select id from public.invitations where invited_user_id is null and id<>(select (public.invitation_preview($1,null)->>'id')::uuid) limit 1",
    token,
  );
  await q("select public.invitation_decision($1,'revoked')", revokedId);
  await q('select public.publish_competition($1)', cid);
  await q('select public.publish_competition($1)', second);
  await actor(null, 'anon');
  assert.equal(
    (await scalar('select public.invitation_preview($1,null)', token))
      .competition.name,
    ruleSet.name,
  );
  assert.equal(
    await scalar('select public.invitation_preview($1,null)', referee),
    null,
  );
  assert.equal(
    await scalar('select public.invitation_preview($1,null)', revoked),
    null,
  );
  await actor(bob);
  assert.equal(
    await scalar('select public.accept_invitation($1,null,1)', token),
    cid,
  );
  assert.equal(
    await scalar('select public.accept_invitation($1,null,1)', token),
    cid,
  );
  await actor(carol);
  assert.equal(
    await scalar('select public.accept_invitation($1,null,1)', referee),
    cid,
  );
  await actor(alice);
  assert.equal(
    await scalar(
      "select use_count from public.invitations where id=(public.invitation_preview($1,null)->>'id')::uuid",
      token,
    ),
    1,
  );
  await q(
    'select public.save_competition($1::jsonb,$2)',
    json({ ...ruleSet, description: 'Version two' }),
    cid,
  );
  await actor(bob);
  await throws('select public.accept_rules($1,1)', /rules have changed/i, cid);
  await q('select public.accept_rules($1,2)', cid);
  await actor(carol);
  await q('select public.accept_rules($1,2)', cid);
  await actor(dave);
  assert.deepEqual(await rows('select id from public.competitions'), []);
  assert.deepEqual(await score(cid), []);
  await q(
    "select set_config('realtime.topic',$1,false)",
    `wagearn-activity-${cid}`,
  );
  assert.deepEqual(await rows('select id from realtime.messages'), []);
  await actor(bob);
  assert.deepEqual(await rows('select id from realtime.messages'), [{ id: 1 }]);
  await actor(dave);
  await throws(
    'select storage_path from public.payment_proofs',
    /permission denied/i,
  );
  log(
    'Private competitions, case-insensitive usernames, invitation revocation, idempotent redemption, and rule consent',
  );

  await actor(null, 'postgres');
  await q(
    'update public.competitions set starts_at=$1 where id in ($2,$3)',
    iso(-2),
    cid,
    second,
  );
  await q('select private.process_competition_lifecycle()');
  await actor(dave);
  await throws('select public.accept_invitation($1,null,2)', /closed/i, token);
  await actor(alice);
  await throws(
    'select public.save_competition($1::jsonb,$2)',
    /locked/i,
    json(ruleSet),
    cid,
  );
  const old = await save(tx('Before competition', 'income', 100, iso(-3)));
  await assert.rejects(submit(cid, old), /outside this round/i);
  const first = await save(tx('Alice first payment', 'income', 10000));
  const ticket = await actor(null, 'service_role').then(() =>
    scalar(
      'select public.begin_proof_upload($1,$2,$3,$4,$5)',
      alice,
      first,
      'example.png',
      'image/png',
      100,
    ),
  );
  assert.ok(ticket);
  await q(
    'select public.register_proof($1,$2,$3,$4,$5,$6,$7)',
    alice,
    first,
    proof,
    'example.png',
    'image/png',
    100,
    'a'.repeat(64),
  );
  await actor(alice);
  const sid = await submit(cid, first);
  await assert.rejects(submit(cid, first), /already submitted/i);
  await throws(
    "select public.review_submission($1,'approve')",
    /independent reviewer/i,
    sid,
  );
  assert.deepEqual(
    (await score(cid)).map((row) => [row.score, row.rank]),
    [
      ['0', 1],
      ['0', 1],
    ],
  );
  const another = await submit(second, first);
  assert.equal((await score(second))[0].progress, '100.00');
  assert.ok(another);
  assert.equal(
    await scalar('select count(*) from public.transactions where id=$1', first),
    1,
  );
  await actor(bob);
  assert.deepEqual(
    await rows(
      'select title,private_notes from public.transactions where id=$1',
      first,
    ),
    [],
  );
  assert.equal(
    (await rows('select * from public.proof_location($1)', proof)).length,
    1,
  );
  await actor(dave);
  assert.deepEqual(
    await rows('select * from public.proof_location($1)', proof),
    [],
  );
  await throws(
    'insert into public.leaderboard_snapshots (competition_id) values ($1)',
    /permission denied/i,
    cid,
  );
  await actor(bob);
  await q("select public.review_submission($1,'approve')", sid);
  await throws(
    "select public.review_submission($1,'approve')",
    /already been reviewed/i,
    sid,
  );
  await q(
    "select public.review_submission($1,'flag','Rate should be reviewed')",
    sid,
  );
  assert.equal((await score(cid))[0].score, '0');
  await throws(
    "select public.review_submission($1,'approve')",
    /cannot resolve/i,
    sid,
  );
  await actor(carol);
  await throws(
    "select public.review_submission($1,'approve')",
    /explain/i,
    sid,
  );
  await q(
    "select public.review_submission($1,'approve','Evidence confirms payment')",
    sid,
  );
  assert.equal((await score(cid))[0].score, '10000');
  assert.deepEqual(
    await rows('select * from public.accepted_entries($1)', cid),
    [],
  );
  log(
    'Ledger isolation, evidence authorization, no self/duplicate approvals, multi-round submissions, and dispute resolution',
  );

  await actor(alice);
  await q(
    'select public.save_transaction($1::jsonb,$2)',
    json(tx('Edited privately', 'income', 20000)),
    first,
  );
  assert.equal((await score(cid))[0].score, '10000');
  const correction = await submit(cid, first, {}, sid);
  assert.equal((await score(cid))[0].score, '0');
  await actor(bob);
  await q("select public.review_submission($1,'approve')", correction);
  assert.equal((await score(cid))[0].score, '20000');
  const expense = await save(tx('SaaS', 'business_expense', 4000));
  const exp = await submit(cid, expense);
  await actor(alice);
  await q("select public.review_submission($1,'approve')", exp);
  assert.equal((await score(cid))[1].score, '-4000');
  const refund = await save(tx('Refund', 'refund', 5000));
  const ref = await submit(cid, refund);
  const foreign = await save(tx('JPY payment', 'income', 101, iso(-1), 'JPY'));
  const foreignSid = await submit(second, foreign, {
    conversion_rate: '0.005',
    conversion_rate_source: 'Agreed fixture rate',
    conversion_rate_date: iso(-2).slice(0, 10),
  });
  assert.equal(
    await scalar(
      'select converted_amount_minor from public.competition_submissions where id=$1',
      foreignSid,
    ),
    51,
  );
  assert.equal(
    await scalar(
      'select status from public.competition_submissions where id=$1',
      foreignSid,
    ),
    'pending',
  );
  await actor(bob);
  await q("select public.review_submission($1,'approve')", ref);
  assert.equal((await score(cid))[0].score, '15000');
  assert.equal(
    (
      await rows(
        'select * from public.get_leaderboard($1,$2,$3)',
        cid,
        iso(-2),
        iso(-1),
      )
    )[0].score,
    '0',
  );
  await actor(null, 'postgres');
  await q(
    'update public.competitions set ends_at=$1,submission_deadline=$2,review_deadline=$3 where id=$4',
    iso(-0.5),
    iso(0.5),
    iso(1),
    cid,
  );
  await q('select private.process_competition_lifecycle()');
  await actor(alice);
  const duringGrace = await save(
    tx('Window already ended, old payment', 'income', 500, iso(-0.75)),
  );
  const pending = await submit(cid, duringGrace);
  const afterRound = await save(tx('Too late', 'income', 500, iso(-0.25)));
  await assert.rejects(submit(cid, afterRound), /outside this round/i);
  log(
    'Immutable snapshots, versioned correction, negative net, refunds, FX rounding, date cutoffs, and grace period',
  );

  await actor(null, 'postgres');
  await q(
    'update public.competitions set submission_deadline=$1,review_deadline=$2 where id=$3',
    iso(-0.3),
    iso(-0.1),
    cid,
  );
  await q('select private.process_competition_lifecycle()');
  await q('select private.process_competition_lifecycle()');
  await actor(alice);
  assert.equal(
    await scalar('select status from public.competitions where id=$1', cid),
    'completed',
  );
  assert.equal(
    await scalar(
      'select status from public.competition_submissions where id=$1',
      pending,
    ),
    'rejected',
  );
  assert.equal(
    await scalar(
      'select count(*) from public.leaderboard_snapshots where competition_id=$1 and is_final',
      cid,
    ),
    2,
  );
  assert.equal((await score(cid))[0].score, '15000');
  const wrapped = await scalar(
    'select statistics_json from public.wrapped_reports where competition_id=$1 and user_id=$2',
    cid,
    alice,
  );
  assert.equal(wrapped.gross, '20000');
  assert.equal(wrapped.net, '15000');
  assert.equal(wrapped.rank, 1);
  await throws(
    'update public.competitions set description=$1 where id=$2',
    /permission denied/i,
    'changed',
    cid,
  );
  const rematch = await scalar(
    'select public.create_rematch($1,$2,$3,false)',
    cid,
    iso(1),
    iso(2),
  );
  assert.notEqual(rematch, cid);
  assert.equal((await score(rematch))[0].score, '0');
  log(
    'Idempotent finalization, immutable standings, deterministic Wrapped, and fresh rematch',
  );

  const earningRound = await newRound({
    ...ruleSet,
    name: 'Earning days test',
    verification_mode: 'trust',
    timezone: 'Africa/Lagos',
  });
  const friendInvite = await scalar(
    'select public.create_invitation($1,$2)',
    earningRound,
    'bob',
  );
  const refereeInvite = await scalar(
    'select public.create_invitation($1,$2,true)',
    earningRound,
    'carol',
  );
  await q('select public.publish_competition($1)', earningRound);
  await actor(bob);
  await q('select public.accept_invitation($1,null,1)', friendInvite);
  await actor(carol);
  await q('select public.accept_invitation($1,null,1)', refereeInvite);
  await actor(null, 'postgres');
  const localTime = (offset, time) =>
    scalar(
      "select ((now() at time zone 'Africa/Lagos')::date + $1::int + $2::time) at time zone 'Africa/Lagos'",
      offset,
      time,
    );
  const firstMorning = await localTime(-4, '00:15');
  const firstEvening = await localTime(-4, '21:15');
  const secondMorning = await localTime(-3, '00:15');
  const gapMorning = await localTime(-2, '00:15');
  const yesterday = await localTime(-1, '00:15');
  await q(
    'update public.competitions set starts_at=$1 where id=$2',
    await localTime(-5, '00:00'),
    earningRound,
  );

  const dayScores = async () =>
    (
      await rows(
        'select * from public.earning_days_leaderboard($1)',
        earningRound,
      )
    ).map(
      ({ username, earning_days, current_streak, best_streak, day_rank }) => [
        username,
        earning_days,
        current_streak,
        best_streak,
        day_rank,
      ],
    );
  await actor(null, 'anon');
  await throws(
    'select * from public.earning_days_leaderboard($1)',
    /permission denied/i,
    earningRound,
  );
  await actor(dave);
  assert.deepEqual(await dayScores(), []);
  await actor(alice);
  assert.deepEqual(await dayScores(), [
    ['alice', 0, 0, 0, null],
    ['bob', 0, 0, 0, null],
  ]);
  for (const [title, kind, time] of [
    ['Early first payment', 'income', firstMorning],
    ['Another payment on the same local day', 'income', firstEvening],
    ['Payment on the next local day', 'income', secondMorning],
    ['Expense between earnings', 'business_expense', gapMorning],
  ])
    await submit(earningRound, await save(tx(title, kind, 100, time)));
  const latest = await save(tx('Latest payment', 'income', 100, yesterday));
  const accepted = await submit(earningRound, latest);

  await actor(bob);
  await submit(
    earningRound,
    await save(tx('Bob first payment', 'income', 100, firstMorning)),
  );
  await submit(
    earningRound,
    await save(tx('Bob latest payment', 'income', 100, yesterday)),
  );
  assert.deepEqual(await dayScores(), [
    ['alice', 3, 1, 2, 1],
    ['bob', 2, 1, 1, 2],
  ]);

  await actor(alice);
  const streakCorrection = await submit(earningRound, latest, {}, accepted);
  assert.deepEqual(await dayScores(), [
    ['alice', 2, 0, 2, 1],
    ['bob', 2, 1, 1, 1],
  ]);
  await actor(bob);
  await q("select public.review_submission($1,'approve')", streakCorrection);
  assert.deepEqual(await dayScores(), [
    ['alice', 3, 1, 2, 1],
    ['bob', 2, 1, 1, 2],
  ]);
  log(
    'Private earning days, local dates, same-day deduplication, ties, streak gaps, and approved corrections',
  );
} catch (error) {
  console.error(error.message);
  if (error.where) console.error(error.where);
  process.exitCode = 1;
} finally {
  await db.close();
}
