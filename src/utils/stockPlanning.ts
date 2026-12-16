import type { PlanningStock } from '../database/queries/planningQueries';
import type { CaseProductConfig } from '../constants/cases';

export const USAGE_DAYS = 30;

export function reorderSuggestions(stock: PlanningStock[], coverageDays: number) {
  return stock.map(item => {
    const dailyUse = item.usedInPeriod / USAGE_DAYS;
    const target = Math.max(0, item.minimum, Math.ceil(dailyUse * coverageDays));
    return {
      ...item,
      target,
      coverDays: dailyUse > 0 ? Math.max(0, item.onHand) / dailyUse : null,
      shortfall: Math.max(0, Math.round((target - item.onHand) * 1000) / 1000),
    };
  }).filter(item => item.onHand <= 0 || item.onHand <= item.target)
    .sort((a, b) => Number(b.onHand <= 0) - Number(a.onHand <= 0)
      || (a.coverDays ?? Infinity) - (b.coverDays ?? Infinity)
      || a.name.localeCompare(b.name));
}

export function planProduction(
  stock: PlanningStock[],
  products: CaseProductConfig[],
  casesByProduct: Record<string, string>,
) {
  const byName = new Map(stock.map(item => [item.name.toLowerCase(), item]));
  const required = new Map<number, { item: PlanningStock; quantity: number }>();
  const missing = new Set<string>();
  let invalidQuantity = false;
  for (const product of products) {
    const value = (casesByProduct[product.key] ?? '').trim();
    if (!value || value === '0') continue;
    const cases = Number(value);
    const bottles = cases * product.bottlesPerCase;
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(bottles)) {
      invalidQuantity = true;
      continue;
    }
    if (!byName.has(product.bottleName.toLowerCase())) missing.add(product.displayName);
    for (const name of [product.preformDbName, product.capDbName]) {
      const item = byName.get(name.toLowerCase());
      if (!item) {
        missing.add(name);
        continue;
      }
      required.set(item.id, { item, quantity: (required.get(item.id)?.quantity ?? 0) + bottles });
    }
  }
  const materials = [...required.values()].map(({ item, quantity }) => ({
    item, quantity, shortfall: Math.max(0, Math.ceil(quantity - item.onHand)),
  }));
  return { materials, missing: [...missing], invalidQuantity };
}
