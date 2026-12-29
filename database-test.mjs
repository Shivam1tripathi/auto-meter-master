import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const db = new PGlite();
const query = async (sql, args = []) => (await db.query(sql, args)).rows;
try {
  await db.exec(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;`);
  await db.exec(
    readFileSync("supabase/migrations/20261227000100_racing.sql", "utf8"),
  );
  const [a, b] = await query(
    "insert into auth.users values(gen_random_uuid()),(gen_random_uuid()) returning id",
  );
  await db.exec("set role anon");
  assert.deepEqual(await query("select * from amm_board('wins','all')"), []);
  await assert.rejects(query("select amm_profile()"), /permission denied/);
  await assert.rejects(query("select amm_start('ghats')"), /permission denied/);
  const user = async ({ id }) => {
    await db.exec("set role authenticated");
    await query("select set_config('test.uid',$1,false)", [id]);
  };
  await user(a);
  await query("select amm_profile('AutoAce','{\"cash\":55}')");
  await assert.rejects(query("select * from amm.drivers"), /permission denied/);
  const [{ ticket }] = await query("select amm_start('ghats') ticket");
  const submit = (time = 300000) =>
    query("select amm_finish($1,$2,1)", [ticket, time]);
  await assert.rejects(submit(), /Invalid race/);
  await db.exec(
    "reset role; update amm.starts set started=now()-interval '6 minutes'",
  );
  await user(b);
  assert.equal((await query("select amm_profile() p"))[0].p, null);
  await assert.rejects(query("select amm_profile('autoace')"), /unique/);
  await assert.rejects(submit(), /Invalid race/);
  await user(a);
  await assert.rejects(submit(1000), /check constraint/);
  await submit();
  await assert.rejects(submit(), /Invalid race/);
  for (const period of ["all", "today", "week"]) {
    const [row] = await query("select * from amm_board('ghats',$1)", [period]);
    assert.equal(row.handle, "AutoAce");
    assert.equal(Number(row.score), 300000);
    assert(row.mine);
  }
  await user(b);
  const [win] = await query("select * from amm_board('wins','all')");
  assert.equal(Number(win.score), 1);
  assert(!win.mine);
  console.log(
    "Passed Supabase migration, profile isolation, ranking and race validation",
  );

  await db.exec("reset role");
  await db.exec(
    readFileSync(
      "supabase/migrations/20261228000100_browser_drivers.sql",
      "utf8",
    ),
  );
  await db.exec("set role anon");
  const id = a.id;
  const action = async (name, payload = {}, proof = "a".repeat(64)) =>
    (
      await query("select amm_driver($1,$2,$3,$4) result", [
        id,
        proof,
        name,
        JSON.stringify(payload),
      ])
    )[0].result;
  const top = (mode) => query("select * from amm_top_ten($1,$2)", [mode, id]);
  await action("name", { name: "Riya" });
  await assert.rejects(
    action("name", { name: "Wrong" }, "b".repeat(64)),
    /Unknown driver/,
  );
  await assert.rejects(
    query("select * from amm.browser_drivers"),
    /permission denied/,
  );
  for (const [mode, amount] of [
    ["normal", 5000],
    ["normal", 12050],
    ["race", 312000],
    ["race", 309000],
    ["race", 320000],
  ]) {
    const ticket = await action("start", { mode, course: "pink-city" });
    const finish = () => action("finish", { mode, amount, ticket });
    await assert.rejects(finish(), /Invalid/);
    await db.exec(
      "reset role;update amm.browser_runs set started=now()-interval '8 minutes';set role anon",
    );
    await finish();
    await assert.rejects(finish(), /Invalid ticket/);
  }
  await action("name", { name: "Riya 2" });
  await action("backup", { progress: { cash: 12 } });
  assert.equal((await action("profile")).backup.cash, 12);
  assert.equal((await top("race"))[0].handle, "Riya 2");
  assert.equal(Number((await top("race"))[0].score), 309000);
  assert.equal(Number((await top("normal"))[0].score), 17050);
  await db.exec(
    "reset role;insert into amm.browser_drivers(id,credential,display_name,best_ms,earnings_paise) select gen_random_uuid(),''::bytea,'Test'||n,300000+n,50000+n from generate_series(1,15)n;set role anon",
  );
  for (const mode of ["normal", "race"]) {
    const rows = await top(mode);
    assert.equal(rows.length, 10);
    assert.equal(rows[0].handle, mode === "race" ? "Test1" : "Test15");
    assert(!rows.some((r) => r.mine));
  }
  console.log(
    "Passed browser ownership, rename, top ten, best times and cumulative earnings",
  );
} finally {
  await db.close();
}
