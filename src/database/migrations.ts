import { type SQLiteDatabase } from 'expo-sqlite';

const DB_VERSION = 7;

/**
 * Run all pending migrations on the database.
 * Uses PRAGMA user_version to track schema version.
 */
export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  // Enable auto_vacuum before any tables are created (must be on a fresh DB or after VACUUM)
  await db.execAsync('PRAGMA auto_vacuum = FULL;');

  const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const currentVersion = result?.user_version ?? 0;

  if (currentVersion < 1) {
    await migrateV1(db);
  }

  if (currentVersion < 2) {
    await migrateV2(db);
  }

  if (currentVersion < 3) {
    await migrateV3(db);
  }

  if (currentVersion < 4) {
    await migrateV4(db);
  }

  if (currentVersion < 5) {
    await migrateV5(db);
  }

  if (currentVersion < 6) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS receivable_invoices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reference TEXT NOT NULL COLLATE NOCASE,
        customer TEXT NOT NULL,
        issued_on TEXT NOT NULL,
        due_on TEXT NOT NULL CHECK (due_on >= issued_on),
        amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
        UNIQUE (reference, issued_on)
      );
      CREATE TABLE IF NOT EXISTS receivable_receipts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id INTEGER NOT NULL REFERENCES receivable_invoices(id),
        received_on TEXT NOT NULL,
        amount_paise INTEGER NOT NULL CHECK (amount_paise > 0)
      );
      CREATE INDEX IF NOT EXISTS idx_receivable_receipts_invoice ON receivable_receipts(invoice_id);
    `);
  }

  if (currentVersion < 7) {
    await db.execAsync(`CREATE TABLE IF NOT EXISTS production_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT, customer TEXT NOT NULL,
      production_date TEXT NOT NULL, supply_date TEXT NOT NULL, items TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'planned',
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );`);
  }
  await db.execAsync(`PRAGMA user_version = ${DB_VERSION};`);
}

/**
 * V1: Initial schema — all core tables + seed data.
 */
async function migrateV1(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    -- Preform Types
    CREATE TABLE IF NOT EXISTS preform_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit_label TEXT NOT NULL DEFAULT 'units',
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 500,
      conversion_factor REAL NOT NULL DEFAULT 1,
      conversion_unit_label TEXT NOT NULL DEFAULT 'units'
    );

    -- Purchases
    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      preform_type_id INTEGER NOT NULL,
      quantity REAL NOT NULL,
      rate REAL NOT NULL,
      supplier TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT,
      FOREIGN KEY (preform_type_id) REFERENCES preform_types(id)
    );

    -- Sales
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      preform_type_id INTEGER NOT NULL,
      quantity REAL NOT NULL,
      rate REAL NOT NULL,
      customer TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT,
      FOREIGN KEY (preform_type_id) REFERENCES preform_types(id)
    );

    -- Stock Adjustments
    CREATE TABLE IF NOT EXISTS stock_adjustments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      preform_type_id INTEGER NOT NULL,
      quantity_delta REAL NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (preform_type_id) REFERENCES preform_types(id)
    );

    -- Monthly Reports
    CREATE TABLE IF NOT EXISTS monthly_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      generated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Settings (key-value store)
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );

    -- Activity & System Logs
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action_type TEXT NOT NULL,
      action TEXT NOT NULL,
      description TEXT NOT NULL,
      details TEXT,
      user_email TEXT,
      user_role TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Indexes for performance
    CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(date);
    CREATE INDEX IF NOT EXISTS idx_purchases_type ON purchases(preform_type_id);
    CREATE INDEX IF NOT EXISTS idx_purchases_deleted ON purchases(deleted_at);
    CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(date);
    CREATE INDEX IF NOT EXISTS idx_sales_type ON sales(preform_type_id);
    CREATE INDEX IF NOT EXISTS idx_sales_deleted ON sales(deleted_at);
    CREATE INDEX IF NOT EXISTS idx_adjustments_date ON stock_adjustments(date);
    CREATE INDEX IF NOT EXISTS idx_adjustments_type ON stock_adjustments(preform_type_id);
    CREATE INDEX IF NOT EXISTS idx_reports_month_year ON monthly_reports(month, year);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_type ON activity_logs(action_type);
  `);

  // Seed default preform sizes
  const existingTypes = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM preform_types'
  );
  
  if (!existingTypes || existingTypes.count === 0) {
    await db.execAsync(`
      INSERT INTO preform_types (name, unit_label, sort_order, low_stock_threshold) VALUES
        ('300ml bottle', 'units', 1, 500),
        ('500ml bottle', 'units', 2, 500),
        ('1ltr bottle', 'units', 3, 500),
        ('2ltr bottle', 'units', 4, 500);
    `);
  }

  // Seed default settings
  await db.execAsync(`
    INSERT OR IGNORE INTO settings (key, value) VALUES
      ('dark_mode', 'false'),
      ('pin_enabled', 'false'),
      ('pin_code', ''),
      ('biometric_enabled', 'false'),
      ('currency_symbol', '₹'),
      ('app_version', '1.0.0');
  `);
}

export const RAW_MATERIAL_SEEDS = [
  { name: 'Preform (7g)', unit_label: 'Nos', sort_order: 1, low_stock_threshold: 500 },
  { name: 'Preform (10g)', unit_label: 'Nos', sort_order: 2, low_stock_threshold: 500 },
  { name: 'Preform (16g)', unit_label: 'Nos', sort_order: 3, low_stock_threshold: 500 },
  { name: 'Preform (28.5g)', unit_label: 'Nos', sort_order: 4, low_stock_threshold: 500 },
  { name: 'Cap', unit_label: 'Nos', sort_order: 5, low_stock_threshold: 500 },
  { name: 'Label (300ml bottle)', unit_label: 'Kg', sort_order: 6, low_stock_threshold: 20 },
  { name: 'Label (500ml bottle)', unit_label: 'Kg', sort_order: 7, low_stock_threshold: 20 },
  { name: 'Label (1ltr bottle)', unit_label: 'Kg', sort_order: 8, low_stock_threshold: 20 },
  { name: 'Label (2ltr bottle)', unit_label: 'Kg', sort_order: 9, low_stock_threshold: 20 },
  { name: 'Label (sq label)', unit_label: 'Kg', sort_order: 10, low_stock_threshold: 20 },
  { name: 'Shrink Roll (500mm)', unit_label: 'Kg', sort_order: 11, low_stock_threshold: 30 },
  { name: 'Shrink Roll (550mm)', unit_label: 'Kg', sort_order: 12, low_stock_threshold: 30 },
  { name: 'Gum', unit_label: 'Kg', sort_order: 13, low_stock_threshold: 15 },
  { name: 'Ink', unit_label: 'Ltr', sort_order: 14, low_stock_threshold: 10 },
  { name: 'Solvent', unit_label: 'Nos', sort_order: 15, low_stock_threshold: 10 },
];

/**
 * V2: Ensure all 7 raw materials with their 15 variants and units exist in preform_types table.
 */
async function migrateV2(db: SQLiteDatabase): Promise<void> {
  await ensureRawMaterialsSeeded(db);
}

/**
 * V3: Convert all '300ml', '500ml', '1L', '2L' to '300ml bottle', '500ml bottle', '1ltr bottle', '2ltr bottle'.
 */
async function migrateV3(db: SQLiteDatabase): Promise<void> {
  await renameBottlesToStandard(db);
}

/**
 * V4: Create case_conversions table for tracking raw materials -> finished water bottle cases conversion.
 */
async function migrateV4(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS case_conversions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bottle_type_id INTEGER NOT NULL,
      bottle_name TEXT NOT NULL,
      cases_quantity REAL NOT NULL,
      bottles_per_case INTEGER NOT NULL,
      total_bottles REAL NOT NULL,
      preform_type_id INTEGER,
      preform_name TEXT NOT NULL,
      preform_quantity REAL NOT NULL,
      cap_type_id INTEGER,
      cap_name TEXT NOT NULL,
      cap_quantity REAL NOT NULL,
      label_type_id INTEGER,
      label_name TEXT,
      label_quantity REAL DEFAULT 0,
      date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT,
      FOREIGN KEY (bottle_type_id) REFERENCES preform_types(id)
    );

    CREATE INDEX IF NOT EXISTS idx_case_conversions_date ON case_conversions(date);
    CREATE INDEX IF NOT EXISTS idx_case_conversions_bottle ON case_conversions(bottle_type_id);
    CREATE INDEX IF NOT EXISTS idx_case_conversions_deleted ON case_conversions(deleted_at);
  `);
}

/**
 * V5: Create activity_logs table for audit trail and system event tracking.
 */
async function migrateV5(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action_type TEXT NOT NULL,
      action TEXT NOT NULL,
      description TEXT NOT NULL,
      details TEXT,
      user_email TEXT,
      user_role TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_type ON activity_logs(action_type);
  `);
}

async function renameBottlesToStandard(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    UPDATE preform_types SET name = '300ml bottle' WHERE name IN ('300ml', '300ML', '300 ml');
    UPDATE preform_types SET name = '500ml bottle' WHERE name IN ('500ml', '500ML', '500 ml');
    UPDATE preform_types SET name = '1ltr bottle' WHERE name IN ('1L', '1l', '1lt', '1Lt', '1 L', '1 liter', '1 ltr');
    UPDATE preform_types SET name = '2ltr bottle' WHERE name IN ('2L', '2l', '2lt', '2Lt', '2 L', '2 liter', '2 ltr');
    UPDATE preform_types SET name = 'Label (300ml bottle)' WHERE name IN ('Label (300ml)', 'Label (300 ml)');
    UPDATE preform_types SET name = 'Label (500ml bottle)' WHERE name IN ('Label (500ml)', 'Label (500 ml)');
    UPDATE preform_types SET name = 'Label (1ltr bottle)' WHERE name IN ('Label (1lt)', 'Label (1L)', 'Label (1 ltr)', 'Label (1 liter)');
    UPDATE preform_types SET name = 'Label (2ltr bottle)' WHERE name IN ('Label (2lt)', 'Label (2L)', 'Label (2 ltr)', 'Label (2 liter)');
  `);
}

/**
 * Idempotently seeds or ensures all 15 raw material types exist in the database.
 */
export async function ensureRawMaterialsSeeded(db: SQLiteDatabase): Promise<void> {
  await renameBottlesToStandard(db);
  await db.execAsync(`
    UPDATE preform_types SET unit_label = 'Nos' WHERE name LIKE 'Preform%';
  `);

  for (const item of RAW_MATERIAL_SEEDS) {
    const existing = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM preform_types WHERE name = ?',
      [item.name]
    );
    if (!existing) {
      await db.runAsync(
        `INSERT INTO preform_types (name, unit_label, sort_order, low_stock_threshold, active)
         VALUES (?, ?, ?, ?, 1)`,
        [item.name, item.unit_label, item.sort_order, item.low_stock_threshold]
      );
    }
  }
}

