import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('shared inventory preserves roles, atomic stock, edits, retries and reversals', async () => {
  const db = new PGlite();
  const owner = randomUUID(), manager = randomUUID();
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key,email text);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;
      create publication supabase_realtime;
    `);
    const migration = await readFile(new URL('../supabase/migrations/20261216140420_shared_inventory.sql', import.meta.url), 'utf8');
    await db.exec(migration);
    await db.query('insert into auth.users(id,email) values ($1,$2),($3,$4)', [owner,'owner@test.local',manager,'manager@test.local']);
    await db.query("update public.user_profiles set role='boss',active=true where id=$1", [owner]);
    await db.query('update public.user_profiles set active=true where id=$1', [manager]);
    async function as(user) {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
      await db.exec('set role authenticated');
    }
    async function mutate(operation, payload, id = randomUUID()) {
      const { rows } = await db.query('select public.kbb_inventory_mutate($1,$2,$3::jsonb) as data', [id,operation,JSON.stringify(payload)]);
      return rows[0].data;
    }
    const snapshot = async () => (await db.query('select public.kbb_inventory_snapshot() as data')).rows[0].data;
    const balance = (s,id) => s.purchases.filter(x=>x.preform_type_id===id&&!x.deleted_at).reduce((n,x)=>n+Number(x.quantity),0)
      - s.sales.filter(x=>x.preform_type_id===id&&!x.deleted_at).reduce((n,x)=>n+Number(x.quantity),0)
      + s.stock_adjustments.filter(x=>x.preform_type_id===id).reduce((n,x)=>n+Number(x.quantity_delta),0);
    await as(owner);
    const initial = await snapshot();
    const item = name => initial.raw_materials.find(x=>x.name===name).id;
    const bottle = item('500ml bottle'), preform = item('Preform (10g)'), cap = item('Cap');
    const date = '2026-12-16';
    const purchase = await mutate('purchase_create', { entries: [{preformTypeId:preform,quantity:200,rate:1},{preformTypeId:cap,quantity:200,rate:1}],date });
    assert.equal(purchase.result.ids.length,2);
    await as(manager);
    assert.equal(balance(await snapshot(),preform),200,'manager sees the owner purchase');
    await assert.rejects(mutate('purchase_create',{entries:[{preformTypeId:cap,quantity:1,rate:1}],date}),/Only the owner/);
    await assert.rejects(db.query("update public.user_profiles set role='boss' where id=$1",[manager]),/permission denied/);
    const conversion = await mutate('conversion_create', { bottleTypeId:bottle,casesQuantity:2,date });
    assert.equal(balance(conversion.snapshot,bottle),48);
    assert.equal(balance(conversion.snapshot,preform),152);
    const request = randomUUID();
    const payload = {entries:[{preformTypeId:bottle,quantity:30,rate:2}],date};
    const sale = await mutate('sale_create',payload,request);
    const retry = await mutate('sale_create',payload,request);
    assert.equal(sale.result.id,retry.result.id,'a lost response can be retried without a second sale');
    assert.equal(balance(retry.snapshot,bottle),18);
    const competing = await Promise.allSettled([1,2].map(()=>mutate('sale_create',{entries:[{preformTypeId:bottle,quantity:12,rate:2}],date})));
    assert.equal(competing.filter(x=>x.status==='fulfilled').length,1,'the remaining stock cannot be sold twice');
    assert.equal(balance(await snapshot(),bottle),6);
    const failedBatch = {entries:[{preformTypeId:bottle,quantity:1,rate:2},{preformTypeId:bottle,quantity:100,rate:2}],date};
    await assert.rejects(mutate('sale_create',failedBatch),/Insufficient stock/);
    assert.equal(balance(await snapshot(),bottle),6,'a failed multi-line sale rolls back every line');
    await as(owner);
    await mutate('purchase_update',{id:purchase.result.ids[0],preformTypeId:preform,quantity:250,rate:1,date});
    await as(manager);
    assert.equal(balance(await snapshot(),preform),202,'purchase edits reach other staff');
    await assert.rejects(mutate('conversion_reverse',{id:conversion.result.id}),/already been sold/);
    await mutate('sale_delete',{id:sale.result.id});
    const remaining = (await snapshot()).sales.find(x=>!x.deleted_at);
    await mutate('sale_delete',{id:remaining.id});
    const reversed = await mutate('conversion_reverse',{id:conversion.result.id});
    assert.equal(balance(reversed.snapshot,bottle),0);
    assert.equal(balance(reversed.snapshot,preform),250);
    assert.ok(reversed.snapshot.case_conversions[0].deleted_at);
    await as(owner);
    const deleted = await mutate('purchase_delete',{id:purchase.result.ids[0]});
    assert.equal(balance(deleted.snapshot,preform),0,'deleted purchases no longer contribute to stock');
    const marker = await mutate('material_create',{name:'Test material',unitLabel:'kg'});
    await mutate('material_update',{id:marker.result.id,updates:{active:0,low_stock_threshold:12}});
    assert.equal((await snapshot()).raw_materials.find(x=>x.id===marker.result.id).active,false);
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub','',false)");
    await db.exec('set role anon');
    await assert.rejects(snapshot(),/permission denied/);
    await assert.rejects(db.query('select * from public.raw_materials'),/permission denied/);
  } finally { await db.close(); }
});
