import { RAW_MATERIALS, formatVariantDbName } from '../constants/rawMaterials';

export function isFinishedBottle(name: string) {
  return /\bbottle\b/i.test(name) && !/^label\b/i.test(name.trim());
}

export function purchaseSelection(name?: string) {
  for (const material of RAW_MATERIALS) {
    const variety = material.varieties.find(value => formatVariantDbName(material, value).toLowerCase() === name?.toLowerCase());
    if (variety) return { material, variety };
  }
  return null;
}
