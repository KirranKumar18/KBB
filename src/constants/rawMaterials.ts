export interface RawMaterialDefinition {
  id: string;
  name: string;
  unit: 'Kg' | 'Nos' | 'Ltr';
  varieties: string[];
  hasMultipleVarieties: boolean;
  icon: string;
  stepDelta: number;
}

export const RAW_MATERIALS: RawMaterialDefinition[] = [
  {
    id: 'preform',
    name: 'Preform',
    unit: 'Nos',
    varieties: ['7g', '10g', '16g', '28.5g'],
    hasMultipleVarieties: true,
    icon: 'bottle-tonic-outline',
    stepDelta: 100,
  },
  {
    id: 'cap',
    name: 'Cap',
    unit: 'Nos',
    varieties: ['Standard'],
    hasMultipleVarieties: false,
    icon: 'circle-slice-8',
    stepDelta: 500,
  },
  {
    id: 'label',
    name: 'Label',
    unit: 'Kg',
    varieties: ['300ml bottle', '500ml bottle', '1ltr bottle', '2ltr bottle', 'sq label'],
    hasMultipleVarieties: true,
    icon: 'label-outline',
    stepDelta: 20,
  },
  {
    id: 'shrink_roll',
    name: 'Shrink Roll',
    unit: 'Kg',
    varieties: ['500mm', '550mm'],
    hasMultipleVarieties: true,
    icon: 'cylinder',
    stepDelta: 25,
  },
  {
    id: 'gum',
    name: 'Gum',
    unit: 'Kg',
    varieties: ['Standard'],
    hasMultipleVarieties: false,
    icon: 'barrel',
    stepDelta: 10,
  },
  {
    id: 'ink',
    name: 'Ink',
    unit: 'Ltr',
    varieties: ['Standard'],
    hasMultipleVarieties: false,
    icon: 'water-outline',
    stepDelta: 5,
  },
  {
    id: 'solvent',
    name: 'Solvent',
    unit: 'Nos',
    varieties: ['Standard'],
    hasMultipleVarieties: false,
    icon: 'flask-outline',
    stepDelta: 10,
  },
];

/**
 * Returns the standardized name stored in the database for a material and variety.
 * e.g. "Preform (7g)", "Cap", "Label (500ml)"
 */
export function formatVariantDbName(material: RawMaterialDefinition, variety: string): string {
  if (!material.hasMultipleVarieties || variety === 'Standard' || variety === 'only one') {
    return material.name;
  }
  return `${material.name} (${variety})`;
}

/**
 * Extract weight in grams from preform variety string (e.g. "7g" -> 7, "28.5g" -> 28.5).
 */
export function getVarietyWeightInGrams(variety: string): number {
  const match = variety.match(/([\d.]+)\s*g/i);
  if (match) {
    const val = parseFloat(match[1]);
    if (!isNaN(val) && val > 0) return val;
  }
  const num = parseFloat(variety);
  return !isNaN(num) && num > 0 ? num : 10;
}

/**
 * Calculate piece count of preforms given bulk weight in kg and variety weight in grams.
 * Formula: Count = (bulkKg * 1000) / varietyGrams
 */
export function calculatePreformCount(bulkKg: number, varietyGrams: number): number {
  if (bulkKg <= 0 || varietyGrams <= 0) return 0;
  return Math.round((bulkKg * 1000) / varietyGrams);
}

