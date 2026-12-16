import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import ts from 'typescript';

async function loadTypeScript(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
  return import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
}

test('cloud cache atomically replaces inventory, rejects stale snapshots and preserves failed imports', async () => {
  const { runMigrations } = await loadTypeScript('../src/database/migrations.ts');
  const { applyInventorySnapshot } = await loadTypeScript('../src/services/inventoryCache.ts');
  const sql = new DatabaseSync(':memory:');
  const args = values => Array.isArray(values[0]) ? values[0] : values;
  const db = {
    execAsync: async text => sql.exec(text),
    getFirstAsync: async (text,...values) => sql.prepare(text).get(...args(values)) ?? null,
    getAllAsync: async (text,...values) => sql.prepare(text).all(...args(values)),
    runAsync: async (text,...values) => sql.prepare(text).run(...args(values)),
    withTransactionAsync: async task => {
      sql.exec('begin');
      try { await task(); sql.exec('commit'); }
      catch (error) { sql.exec('rollback'); throw error; }
    },
  };
  try {
    await runMigrations(db);
    const base = {version:1,revision:2,raw_materials:[{id:44,name:'Shared cap',unit_label:'Nos',active:true,sort_order:1,low_stock_threshold:50,conversion_factor:1,conversion_unit_label:'units'}],purchases:[],sales:[],stock_adjustments:[],case_conversions:[]};
    assert.equal(await applyInventorySnapshot(db,base),true);
    assert.equal((await db.getFirstAsync('select count(*) n from preform_types')).n,1,'device seeds do not mix into shared stock');
    const updated = {...base,revision:3,purchases:[{id:900,preform_type_id:44,quantity:100,rate:1,supplier:'Owner',date:'2026-12-16',notes:'',created_at:'2026-12-16T12:00:00Z',updated_at:'2026-12-16T12:00:00Z',deleted_at:null}]};
    await applyInventorySnapshot(db,updated);
    assert.equal((await db.getFirstAsync('select sum(quantity) n from purchases')).n,100);
    assert.equal(await applyInventorySnapshot(db,base),false,'a delayed older response cannot erase newer stock');
    assert.equal((await db.getFirstAsync('select sum(quantity) n from purchases')).n,100);
    await assert.rejects(applyInventorySnapshot(db,{...updated,revision:4,raw_materials:[{id:44}]}),/NOT NULL/);
    assert.equal((await db.getFirstAsync('select name from preform_types')).name,'Shared cap','a failed cache transaction restores its original rows');
    assert.equal((await db.getFirstAsync('select count(*) n from purchases')).n,1);
    await assert.rejects(applyInventorySnapshot(db,{...base,revision:5,raw_materials:[base.raw_materials[0],base.raw_materials[0]]}),/invalid records/);
    await applyInventorySnapshot(db,{...base,revision:6});
    assert.equal((await db.getFirstAsync('select count(*) n from purchases')).n,0,'remote removal is reflected in the next snapshot');
  } finally { sql.close(); }
});
