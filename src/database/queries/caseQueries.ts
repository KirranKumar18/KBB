import { usesSharedInventory, commitInventoryMutation } from '../../services/sharedInventory';
import { type SQLiteDatabase } from 'expo-sqlite';
import { CaseConversion } from '../../types';
import { CASE_PRODUCTS, getCaseProductConfig } from '../../constants/cases';

export interface RecordCaseConversionInput {
  bottleTypeId: number;
  bottleName: string;
  casesQuantity: number;
  bottlesPerCase: number;
  totalBottles: number;
  preformTypeId: number;
  preformName: string;
  preformQuantity: number;
  capTypeId: number;
  capName: string;
  capQuantity: number;
  labelTypeId?: number | null;
  labelName?: string | null;
  labelQuantity?: number;
  date: string;
  notes?: string;
}

/**
 * Record a new case conversion and immediately adjust raw material & bottle stocks.
 *
 * Atomically:
 * 1. Inserts a record into `case_conversions`.
 * 2. Deducts preform stock (-preformQuantity).
 * 3. Deducts cap stock (-capQuantity).
 * 4. Deducts label stock (-labelQuantity) if provided.
 * 5. Adds finished bottle stock (+totalBottles).
 */
export async function recordCaseConversion(
  db: SQLiteDatabase,
  input: RecordCaseConversionInput
): Promise<number> {
  if (usesSharedInventory()) return (await commitInventoryMutation(db, 'conversion_create', input)).id;

  const now = new Date().toISOString();
  let insertId = 0;

  await db.withTransactionAsync(async () => {
    // 1. Insert into case_conversions
    const result = await db.runAsync(
      `INSERT INTO case_conversions (
        bottle_type_id, bottle_name, cases_quantity, bottles_per_case, total_bottles,
        preform_type_id, preform_name, preform_quantity,
        cap_type_id, cap_name, cap_quantity,
        label_type_id, label_name, label_quantity,
        date, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.bottleTypeId,
        input.bottleName,
        input.casesQuantity,
        input.bottlesPerCase,
        input.totalBottles,
        input.preformTypeId,
        input.preformName,
        input.preformQuantity,
        input.capTypeId,
        input.capName,
        input.capQuantity,
        input.labelTypeId ?? null,
        input.labelName ?? null,
        input.labelQuantity ?? 0,
        input.date,
        input.notes ?? '',
        now,
      ]
    );

    insertId = result.lastInsertRowId;

    const caseDesc = `${input.casesQuantity} case${input.casesQuantity > 1 ? 's' : ''} (${input.bottleName})`;

    // 2. Deduct Preform stock
    await db.runAsync(
      `INSERT INTO stock_adjustments (preform_type_id, quantity_delta, reason, date, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        input.preformTypeId,
        -Math.abs(input.preformQuantity),
        `Case conversion: -${input.preformQuantity} preforms for ${caseDesc}`,
        input.date,
        now,
      ]
    );

    // 3. Deduct Cap stock
    await db.runAsync(
      `INSERT INTO stock_adjustments (preform_type_id, quantity_delta, reason, date, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        input.capTypeId,
        -Math.abs(input.capQuantity),
        `Case conversion: -${input.capQuantity} caps for ${caseDesc}`,
        input.date,
        now,
      ]
    );

    // 4. Deduct Label stock if applicable
    if (input.labelTypeId && input.labelQuantity && input.labelQuantity > 0) {
      await db.runAsync(
        `INSERT INTO stock_adjustments (preform_type_id, quantity_delta, reason, date, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          input.labelTypeId,
          -Math.abs(input.labelQuantity),
          `Case conversion: -${input.labelQuantity} labels for ${caseDesc}`,
          input.date,
          now,
        ]
      );
    }

    // 5. Add Finished Bottle stock
    await db.runAsync(
      `INSERT INTO stock_adjustments (preform_type_id, quantity_delta, reason, date, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        input.bottleTypeId,
        Math.abs(input.totalBottles),
        `Case conversion: +${input.totalBottles} bottles from ${caseDesc}`,
        input.date,
        now,
      ]
    );
  });

  return insertId;
}

/**
 * Retrieve case conversions history.
 */
export async function getCaseConversions(
  db: SQLiteDatabase,
  limit: number = 50,
  offset: number = 0,
  bottleTypeId?: number
): Promise<CaseConversion[]> {
  let query = `
    SELECT * FROM case_conversions
    WHERE deleted_at IS NULL
  `;
  const params: any[] = [];

  if (bottleTypeId) {
    query += ' AND bottle_type_id = ?';
    params.push(bottleTypeId);
  }

  query += ' ORDER BY date DESC, created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return await db.getAllAsync<CaseConversion>(query, params);
}

/**
 * Delete / Reverse a case conversion, cleanly rolling back the stock adjustments.
 */
export async function deleteCaseConversion(
  db: SQLiteDatabase,
  conversionId: number
): Promise<void> {
  if (usesSharedInventory()) { await commitInventoryMutation(db, 'conversion_reverse', { id: conversionId }); return; }

  const conv = await db.getFirstAsync<CaseConversion>(
    'SELECT * FROM case_conversions WHERE id = ? AND deleted_at IS NULL',
    [conversionId]
  );

  if (!conv) {
    throw new Error('Case conversion record not found or already deleted');
  }

  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    // 1. Mark as deleted
    await db.runAsync(
      'UPDATE case_conversions SET deleted_at = ? WHERE id = ?',
      [now, conversionId]
    );

    const rollbackDesc = `Rollback conversion #${conversionId} (${conv.cases_quantity} cs ${conv.bottle_name})`;

    // 2. Restore Preform stock
    if (conv.preform_type_id && conv.preform_quantity > 0) {
      await db.runAsync(
        `INSERT INTO stock_adjustments (preform_type_id, quantity_delta, reason, date, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          conv.preform_type_id,
          Math.abs(conv.preform_quantity),
          `Reversed: +${conv.preform_quantity} preforms from ${rollbackDesc}`,
          conv.date,
          now,
        ]
      );
    }

    // 3. Restore Cap stock
    if (conv.cap_type_id && conv.cap_quantity > 0) {
      await db.runAsync(
        `INSERT INTO stock_adjustments (preform_type_id, quantity_delta, reason, date, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          conv.cap_type_id,
          Math.abs(conv.cap_quantity),
          `Reversed: +${conv.cap_quantity} caps from ${rollbackDesc}`,
          conv.date,
          now,
        ]
      );
    }

    // 4. Restore Label stock
    if (conv.label_type_id && conv.label_quantity && conv.label_quantity > 0) {
      await db.runAsync(
        `INSERT INTO stock_adjustments (preform_type_id, quantity_delta, reason, date, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          conv.label_type_id,
          Math.abs(conv.label_quantity),
          `Reversed: +${conv.label_quantity} labels from ${rollbackDesc}`,
          conv.date,
          now,
        ]
      );
    }

    // 5. Deduct Finished Bottle stock
    if (conv.bottle_type_id && conv.total_bottles > 0) {
      await db.runAsync(
        `INSERT INTO stock_adjustments (preform_type_id, quantity_delta, reason, date, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          conv.bottle_type_id,
          -Math.abs(conv.total_bottles),
          `Reversed: -${conv.total_bottles} bottles from ${rollbackDesc}`,
          conv.date,
          now,
        ]
      );
    }
  });
}

export interface CaseProductionSummary {
  totalCasesAllTime: number;
  totalCasesThisMonth: number;
  totalBottlesThisMonth: number;
  casesToday: number;
  byProduct: {
    key: string;
    displayName: string;
    bottleName: string;
    bottlesPerCase: number;
    casesMonth: number;
    bottlesMonth: number;
    currentBottleStock: number;
    currentCasesAvailable: number;
  }[];
}

/**
 * Get aggregated case production statistics.
 */
export async function getCaseProductionSummary(
  db: SQLiteDatabase
): Promise<CaseProductionSummary> {
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const todayStr = `${currentMonthStr}-${String(now.getDate()).padStart(2, '0')}`;

  const allTime = await db.getFirstAsync<{ totalCases: number }>(
    `SELECT COALESCE(SUM(cases_quantity), 0) AS totalCases
     FROM case_conversions WHERE deleted_at IS NULL`
  );

  const thisMonth = await db.getFirstAsync<{ totalCases: number; totalBottles: number }>(
    `SELECT COALESCE(SUM(cases_quantity), 0) AS totalCases,
            COALESCE(SUM(total_bottles), 0) AS totalBottles
     FROM case_conversions
     WHERE deleted_at IS NULL AND strftime('%Y-%m', date) = ?`,
    [currentMonthStr]
  );

  const today = await db.getFirstAsync<{ totalCases: number }>(
    `SELECT COALESCE(SUM(cases_quantity), 0) AS totalCases
     FROM case_conversions
     WHERE deleted_at IS NULL AND date = ?`,
    [todayStr]
  );

  const byProductList = [];

  for (const prod of CASE_PRODUCTS) {
    const monthStats = await db.getFirstAsync<{ cases: number; bottles: number }>(
      `SELECT COALESCE(SUM(cases_quantity), 0) AS cases,
              COALESCE(SUM(total_bottles), 0) AS bottles
       FROM case_conversions
       WHERE deleted_at IS NULL
         AND bottle_name = ?
         AND strftime('%Y-%m', date) = ?`,
      [prod.bottleName, currentMonthStr]
    );

    // Current stock of finished bottle
    const bottleTypeRow = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM preform_types WHERE name = ?',
      [prod.bottleName]
    );

    let currentBottleStock = 0;
    if (bottleTypeRow) {
      const p = await db.getFirstAsync<{ t: number }>(
        'SELECT COALESCE(SUM(quantity), 0) AS t FROM purchases WHERE preform_type_id = ? AND deleted_at IS NULL',
        [bottleTypeRow.id]
      );
      const s = await db.getFirstAsync<{ t: number }>(
        'SELECT COALESCE(SUM(quantity), 0) AS t FROM sales WHERE preform_type_id = ? AND deleted_at IS NULL',
        [bottleTypeRow.id]
      );
      const a = await db.getFirstAsync<{ t: number }>(
        'SELECT COALESCE(SUM(quantity_delta), 0) AS t FROM stock_adjustments WHERE preform_type_id = ?',
        [bottleTypeRow.id]
      );
      currentBottleStock = (p?.t ?? 0) - (s?.t ?? 0) + (a?.t ?? 0);
    }

    const currentCasesAvailable = Math.max(0, Math.floor(currentBottleStock / prod.bottlesPerCase));

    byProductList.push({
      key: prod.key,
      displayName: prod.displayName,
      bottleName: prod.bottleName,
      bottlesPerCase: prod.bottlesPerCase,
      casesMonth: monthStats?.cases ?? 0,
      bottlesMonth: monthStats?.bottles ?? 0,
      currentBottleStock,
      currentCasesAvailable,
    });
  }

  return {
    totalCasesAllTime: allTime?.totalCases ?? 0,
    totalCasesThisMonth: thisMonth?.totalCases ?? 0,
    totalBottlesThisMonth: thisMonth?.totalBottles ?? 0,
    casesToday: today?.totalCases ?? 0,
    byProduct: byProductList,
  };
}

/**
 * Resolves all preform_type IDs and current stock levels for a given bottle size.
 */
export async function resolveMaterialsForCaseProduct(
  db: SQLiteDatabase,
  productKey: string
): Promise<{
  bottleType: { id: number; name: string; currentStock: number } | null;
  preformType: { id: number; name: string; currentStock: number } | null;
  capType: { id: number; name: string; currentStock: number } | null;
  labelType: { id: number; name: string; currentStock: number } | null;
}> {
  const config = getCaseProductConfig(productKey);
  if (!config) {
    return { bottleType: null, preformType: null, capType: null, labelType: null };
  }

  const allTypes = await db.getAllAsync<{ id: number; name: string }>(
    'SELECT id, name FROM preform_types'
  );

  const getStock = async (typeId: number) => {
    const p = await db.getFirstAsync<{ t: number }>(
      'SELECT COALESCE(SUM(quantity), 0) AS t FROM purchases WHERE preform_type_id = ? AND deleted_at IS NULL',
      [typeId]
    );
    const s = await db.getFirstAsync<{ t: number }>(
      'SELECT COALESCE(SUM(quantity), 0) AS t FROM sales WHERE preform_type_id = ? AND deleted_at IS NULL',
      [typeId]
    );
    const a = await db.getFirstAsync<{ t: number }>(
      'SELECT COALESCE(SUM(quantity_delta), 0) AS t FROM stock_adjustments WHERE preform_type_id = ?',
      [typeId]
    );
    return (p?.t ?? 0) - (s?.t ?? 0) + (a?.t ?? 0);
  };

  // 1. Bottle
  let bottleTypeRow = allTypes.find((t) => t.name.toLowerCase() === config.bottleName.toLowerCase());
  let bottleType = null;
  if (bottleTypeRow) {
    bottleType = {
      id: bottleTypeRow.id,
      name: bottleTypeRow.name,
      currentStock: await getStock(bottleTypeRow.id),
    };
  }

  // 2. Preform (Match Preform (10g) or 10g or 500ml preform)
  let preformTypeRow = allTypes.find(
    (t) =>
      t.name.toLowerCase() === config.preformDbName.toLowerCase() ||
      (t.name.toLowerCase().startsWith('preform') && t.name.toLowerCase().includes(config.preformVariety.toLowerCase()))
  );
  if (!preformTypeRow) {
    preformTypeRow = allTypes.find((t) =>
      t.name.toLowerCase().includes(config.preformVariety.toLowerCase())
    );
  }
  let preformType = null;
  if (preformTypeRow) {
    preformType = {
      id: preformTypeRow.id,
      name: preformTypeRow.name,
      currentStock: await getStock(preformTypeRow.id),
    };
  }

  // 3. Cap
  let capTypeRow = allTypes.find(
    (t) => t.name.toLowerCase() === 'cap' || t.name.toLowerCase().includes('cap')
  );
  let capType = null;
  if (capTypeRow) {
    capType = {
      id: capTypeRow.id,
      name: capTypeRow.name,
      currentStock: await getStock(capTypeRow.id),
    };
  }

  // 4. Label
  let labelTypeRow = allTypes.find(
    (t) =>
      t.name.toLowerCase() === config.labelDbName.toLowerCase() ||
      (t.name.toLowerCase().startsWith('label') && t.name.toLowerCase().includes(config.volumeLabel.toLowerCase().replace(' ', '')))
  );
  let labelType = null;
  if (labelTypeRow) {
    labelType = {
      id: labelTypeRow.id,
      name: labelTypeRow.name,
      currentStock: await getStock(labelTypeRow.id),
    };
  }

  return { bottleType, preformType, capType, labelType };
}
