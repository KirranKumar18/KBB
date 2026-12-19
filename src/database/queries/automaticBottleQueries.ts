import type { SQLiteDatabase } from 'expo-sqlite';
import { CASE_PRODUCTS } from '../../constants/cases';
import { getCurrentStock } from './inventoryQueries';

export const automaticPurchaseReason = (id: number) => `Automatic bottles from purchase #${id}`;

export async function refreshAutomaticBottles(db: SQLiteDatabase, id: number, create = false) {
  const reason = automaticPurchaseReason(id);
  const previous = await db.getAllAsync<{ preform_type_id: number }>('SELECT preform_type_id FROM stock_adjustments WHERE reason = ?', reason);
  if (!create && previous.length === 0) return;
  const purchase = await db.getFirstAsync<{ preform_type_id: number; quantity: number; date: string; deleted_at: string | null; name: string }>(
    'SELECT p.*, t.name FROM purchases p JOIN preform_types t ON t.id=p.preform_type_id WHERE p.id=?', id);
  if (!purchase) return;
  await db.runAsync('DELETE FROM stock_adjustments WHERE reason=?', reason);
  const product = CASE_PRODUCTS.find(item => item.preformDbName.toLowerCase() === purchase.name.toLowerCase());
  if (product && !purchase.deleted_at) {
    const bottle = await db.getFirstAsync<{ id: number }>('SELECT id FROM preform_types WHERE lower(name)=lower(?)', product.bottleName);
    if (!bottle) throw new Error('The finished bottle product is missing. Refresh inventory and retry.');
    const finished = Math.floor(purchase.quantity * 99 / 100);
    if (finished < 1) throw new Error('The purchase must yield at least one finished bottle after 1% wastage.');
    for (const [typeId, delta] of [[purchase.preform_type_id, -purchase.quantity], [bottle.id, finished]]) {
      await db.runAsync('INSERT INTO stock_adjustments(preform_type_id,quantity_delta,reason,date,created_at) VALUES (?,?,?,?,?)',
        typeId, delta, reason, purchase.date, new Date().toISOString());
    }
  }
  for (const item of previous) {
    if (await getCurrentStock(db, item.preform_type_id) < 0) throw new Error('This purchase supplies bottles already sold. Reduce the sale or correct stock before changing this purchase.');
  }
}
