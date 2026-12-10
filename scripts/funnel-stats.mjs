#!/usr/bin/env node
// Temporary, read-only: sign-up -> first lesson funnel, split at 9 Dec 22:00 Tashkent. Prints counts only (no ids, no emails).
import { createClient } from "@libsql/client";

const client = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });
const CUT = "2026-12-09T17:00:00.000Z";
const SINCE = "2026-11-10T00:00:00.000Z";
const q = async (sql, args = []) => (await client.execute({ sql, args })).rows;

try {
  console.log("== app_settings ==");
  for (const r of await q("SELECT key, value, updated_at FROM app_settings ORDER BY key")) console.log(`${r.key} = ${r.value} (saved ${r.updated_at})`);

  const users = await q(`SELECT id, email, telegram_id, role, created_at, lesson_intro_seen_at, lesson_progress, mocks_granted, mocks_unlimited,
      practice_per_day, practice_unlimited, exam_date, exam_date_skipped_at, part2_start
    FROM users WHERE kind = 'registered' AND merged_into_user_id IS NULL AND created_at >= ? ORDER BY created_at`, [SINCE]);
  console.log(`\n== registered since ${SINCE}: ${users.length} ==`);
  const rows = [];
  let i = 0;
  for (const u of users) {
    i++;
    const test = /@example\.com$/i.test(String(u.email ?? ""));
    let done = [], opened = [];
    try {
      const p = JSON.parse(String(u.lesson_progress ?? "null")) ?? {};
      done = Object.keys(p.done ?? {});
      opened = Object.keys(p.resume ?? {});
    } catch {}
    const sess = await q("SELECT kind, status, count(*) n FROM practice_sessions WHERE user_id = ? GROUP BY kind, status", [u.id]);
    const att = await q("SELECT status, paid_with, count(*) n FROM speaking_attempts WHERE user_id = ? GROUP BY status, paid_with", [u.id]);
    const ev = await q("SELECT name, count(*) n FROM analytics_events WHERE user_id = ? GROUP BY name ORDER BY n DESC", [u.id]);
    const auth = await q("SELECT count(*) n, max(updated_at) last, group_concat(DISTINCT substr(user_agent, 1, 60)) ua FROM auth_sessions WHERE user_id = ?", [u.id]);
    const acct = await q("SELECT group_concat(provider_id) p FROM auth_accounts WHERE user_id = ?", [u.id]);
    const r = {
      i, cohort: String(u.created_at) >= CUT ? "AFTER" : "before", test, created: String(u.created_at).slice(0, 16),
      via: `${acct[0]?.p ?? "-"}${u.telegram_id ? "+tg" : ""}`, role: u.role, intro: u.lesson_intro_seen_at ? "yes" : "no",
      done: done.length, opened: opened.join(",") || "-", doneList: done.join(",") || "-", mocks: `${u.mocks_granted}${u.mocks_unlimited ? "+unl" : ""}`,
      practice: `${u.practice_per_day ?? "default"}${u.practice_unlimited ? "+unl" : ""}`, exam: u.exam_date ? "set" : u.exam_date_skipped_at ? "skipped" : "-",
      sessions: sess.map((s) => `${s.kind}/${s.status}:${s.n}`).join(" ") || "-",
      attempts: att.map((a) => `${a.status}/${a.paid_with}:${a.n}`).join(" ") || "-",
      events: ev.map((e) => `${e.name}:${e.n}`).join(" ") || "-",
      logins: auth[0]?.n, last: String(auth[0]?.last ?? "-").slice(0, 16), ua: auth[0]?.ua ?? "-",
    };
    rows.push(r);
    console.log(JSON.stringify(r));
  }
  for (const c of ["before", "AFTER"]) {
    const g = rows.filter((r) => r.cohort === c && !r.test);
    const n = (f) => g.filter(f).length;
    console.log(`\n== ${c} (real accounts: ${g.length}) ==`);
    console.log(`intro seen: ${n((r) => r.intro === "yes")}`);
    console.log(`opened any lesson (progress): ${n((r) => r.opened !== "-" || r.done > 0)}`);
    console.log(`finished >=1 lesson: ${n((r) => r.done > 0)}`);
    console.log(`started a mock: ${n((r) => r.sessions.includes("full_mock"))}`);
    console.log(`any attempt: ${n((r) => r.attempts !== "-")}`);
    console.log(`teachers: ${n((r) => r.role === "teacher")}`);
    console.log(`only 1 login session: ${n((r) => Number(r.logins) <= 1)}`);
  }
} finally {
  client.close();
}
