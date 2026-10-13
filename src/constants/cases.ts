export interface CaseProductConfig {
  key: string;
  bottleName: string;
  displayName: string;
  volumeLabel: string;
  bottlesPerCase: number;
  preformVariety: string;
  preformDbName: string;
  capDbName: string;
  labelDbName: string;
  icon: string;
  badgeColor: string;
  lightColor: string;
}

export const CASE_PRODUCTS: CaseProductConfig[] = [
  {
    key: '500ml',
    displayName: '500ml Bottle',
    volumeLabel: '500 ml',
    bottleName: '500ml bottle',
    bottlesPerCase: 24,
    preformVariety: '10g',
    preformDbName: 'Preform (10g)',
    capDbName: 'Cap',
    labelDbName: 'Label (500ml bottle)',
    icon: 'bottle-tonic-outline',
    badgeColor: '#0284C7',
    lightColor: '#E0F2FE',
  },
  {
    key: '1ltr',
    displayName: '1 Liter Bottle',
    volumeLabel: '1 Ltr',
    bottleName: '1ltr bottle',
    bottlesPerCase: 12,
    preformVariety: '16g',
    preformDbName: 'Preform (16g)',
    capDbName: 'Cap',
    labelDbName: 'Label (1ltr bottle)',
    icon: 'bottle-tonic',
    badgeColor: '#0D9488',
    lightColor: '#CCFBF1',
  },
  {
    key: '2ltr',
    displayName: '2 Liter Bottle',
    volumeLabel: '2 Ltr',
    bottleName: '2ltr bottle',
    bottlesPerCase: 9,
    preformVariety: '28.5g',
    preformDbName: 'Preform (28.5g)',
    capDbName: 'Cap',
    labelDbName: 'Label (2ltr bottle)',
    icon: 'bottle-tonic-plus',
    badgeColor: '#7C3AED',
    lightColor: '#EDE9FE',
  },
  {
    key: '300ml',
    displayName: '300ml Bottle',
    volumeLabel: '300 ml',
    bottleName: '300ml bottle',
    bottlesPerCase: 30,
    preformVariety: '7g',
    preformDbName: 'Preform (7g)',
    capDbName: 'Cap',
    labelDbName: 'Label (300ml bottle)',
    icon: 'bottle-wine-outline',
    badgeColor: '#EA580C',
    lightColor: '#FFEDD5',
  },
];

/**
 * Find the case product configuration matching a given bottle name or key.
 */
export function getCaseProductConfig(nameOrKey: string): CaseProductConfig | undefined {
  if (!nameOrKey) return undefined;
  const normalized = nameOrKey.toLowerCase().trim();
  // Ensure labels, raw preforms, caps, etc. are never matched as bottle products
  if (
    normalized.startsWith('label') ||
    normalized.includes('label') ||
    normalized.startsWith('preform') ||
    normalized.includes('cap') ||
    normalized.includes('shrink') ||
    normalized.includes('gum') ||
    normalized.includes('ink') ||
    normalized.includes('solvent')
  ) {
    return undefined;
  }
  const compactNorm = normalized.replace(/\s+/g, '');
  return CASE_PRODUCTS.find((p) => {
    const k = p.key.toLowerCase();
    const b = p.bottleName.toLowerCase();
    const d = p.displayName.toLowerCase();
    const compactB = b.replace(/\s+/g, '');
    return (
      k === normalized ||
      b === normalized ||
      d === normalized ||
      compactNorm === compactB ||
      compactNorm === k ||
      compactNorm.includes(compactB) ||
      (compactNorm.includes(k) && compactNorm.includes('bottle'))
    );
  });
}

export function isBottleProduct(nameOrKey: string): boolean {
  return getCaseProductConfig(nameOrKey) !== undefined;
}

