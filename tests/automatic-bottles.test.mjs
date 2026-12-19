import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import ts from 'typescript';

test('future preform purchases produce bottles atomically and preserve historical stock', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key,email text);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated; create publication supabase_realtime;`);
    for (const name of ['20261216140420_shared_inventory.sql', '20261216155145_production_reminders.sql']) {
      await db.exec(await readFile(new URL('../supabase/migrations/' + name, import.meta.url), 'utf8'));
    }
    const owner = randomUUID();
    await db.query('insert into auth.users values ($1,$2)', [owner, 'owner@test.local']);
    await db.query("update public.user_profiles set role='boss',active=true where id=$1", [owner]);
    const items = (await db.query('select id,name from public.raw_materials')).rows;
    const item = name => items.find(row => row.name === name).id;
    const source = item('Preform (10g)'), bottle = item('500ml bottle');
    await db.query("insert into public.purchases(preform_type_id,quantity,rate,date) values ($1,100,1,'2026-12-18')", [source]);
    await db.exec(await readFile(new URL('../supabase/migrations/20261218090000_automatic_bottles.sql', import.meta.url), 'utf8'));
    const stock = async id => Number((await db.query('select coalesce((select sum(quantity) from public.purchases where preform_type_id=$1 and deleted_at is null),0) - coalesce((select sum(quantity) from public.sales where preform_type_id=$1 and deleted_at is null),0) + coalesce((select sum(quantity_delta) from public.stock_adjustments where preform_type_id=$1),0) as n', [id])).rows[0].n);
    assert.equal(await stock(source), 100);
    assert.equal(await stock(bottle), 0);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [owner]);
    await db.exec('set role authenticated');
    const mutate = async (operation, payload, id = randomUUID()) => (await db.query('select public.kbb_inventory_mutate($1,$2,$3::jsonb) as data', [id, operation, JSON.stringify(payload)])).rows[0].data;
    const request = randomUUID();
    const payload = { entries: [{ preformTypeId: source, quantity: 1000, rate: 1 }], date: '2026-12-18' };
    const saved = await mutate('purchase_create', payload, request);
    assert.equal(await stock(bottle), 990);
    assert.equal(await stock(source), 100);
    await mutate('purchase_create', payload, request);
    assert.equal(await stock(bottle), 990, 'retry must not duplicate bottles');
    const id = saved.result.ids[0];
    await mutate('purchase_update', { id, preformTypeId: source, quantity: 2000, rate: 1, date: payload.date });
    assert.equal(await stock(bottle), 1980);
    const sale = await mutate('sale_create', { entries: [{ preformTypeId: bottle, quantity: 1000, rate: 2, notes: 'Line-specific charges' }], date: payload.date });
    assert.equal(sale.snapshot.sales.find(row => row.id === sale.result.ids[0]).notes, 'Line-specific charges');
    await assert.rejects(mutate('purchase_delete', { id }), /bottles already sold/);
    assert.equal(await stock(bottle), 980, 'failed reversal must preserve stock');
    await mutate('sale_delete', { id: sale.result.ids[0] });
    await mutate('purchase_delete', { id });
    assert.equal(await stock(bottle), 0);
    assert.equal(await stock(source), 100);
    await assert.rejects(mutate('conversion_create', { date: payload.date }), /replaced by automatic/);
    for (const [preform, finished] of [['Preform (7g)', '300ml bottle'], ['Preform (16g)', '1ltr bottle'], ['Preform (28.5g)', '2ltr bottle']]) {
      await mutate('purchase_create', { entries: [{ preformTypeId: item(preform), quantity: 101, rate: 1 }], date: payload.date });
      assert.equal(await stock(item(finished)), 99);
    }
  } finally { await db.close(); }
});

test('invoice GST excludes freight and multi-size allocations preserve every paise', async () => {
  const source = await readFile(new URL('../src/utils/saleCharges.ts', import.meta.url), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  new Function('exports', output)(exports);
  assert.equal(exports.saleTotal(1000, 18, 100).total, 1280);
  for (const amounts of [[240, 450], [0.01, 0.01, 0.01, 0.01], [100, 50, 25, 1]]) {
    const lines = exports.allocateSaleCharges(amounts, 18, 0.02);
    const total = exports.saleTotal(amounts.reduce((a, b) => a + b, 0), 18, 0.02);
    assert.equal(Math.round(lines.reduce((sum, row) => sum + row.transportCost, 0) * 100), 2);
    assert.equal(Math.round(lines.reduce((sum, row) => sum + row.gstAmount, 0) * 100), Math.round(total.gstAmount * 100));
    assert.ok(lines.every(row => row.gstAmount >= 0 && row.transportCost >= 0));
  }
});
