export const REBALANCING_PALETTE = [
  '#2563eb',
  '#f59e42',
  '#48b774',
  '#8b5cf6',
  '#e5322d',
  '#06b6d4',
  '#eab308',
  '#f472b6',
  '#7c3aed',
  '#10b981'
];

export type RebalancingExtra = {
  id: string;
  name: string;
  value: number;
};

export type RebalancingGroup = {
  id: string;
  label: string;
  color: string;
  categoryIds: string[];
  extras: RebalancingExtra[];
};

export type RebalancingPart = {
  kind: 'category' | 'manual';
  name: string;
  value: number;
};

export type RebalancingComputedGroup = RebalancingGroup & {
  parts: RebalancingPart[];
  value: number;
  percent: number;
};

export type RebalancingSlice = {
  id: string;
  label: string;
  color: string;
  value: number;
};

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createRebalancingGroup(index: number): RebalancingGroup {
  const letter = String.fromCharCode(65 + (index % 26));
  return {
    id: newId('grp'),
    label: `Aset ${letter}`,
    color: REBALANCING_PALETTE[index % REBALANCING_PALETTE.length],
    categoryIds: [],
    extras: []
  };
}

export function createRebalancingExtra(): RebalancingExtra {
  return {
    id: newId('ext'),
    name: '',
    value: 0
  };
}

function parseAmount(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value !== 'string') return 0;
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const normalized = trimmed.replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function categoryValueFromAssets(assets: any[], categoryId: string): number {
  const target = String(categoryId);
  if (!target || !Array.isArray(assets)) return 0;
  return assets.reduce((sum, asset) => {
    if (!asset || String(asset.category_id) !== target) return sum;
    return sum + parseAmount(asset.total_value ?? asset.value);
  }, 0);
}

export function storageKey(userId?: string | null): string {
  return userId ? `asset-tracker:rebalancing:${userId}` : 'asset-tracker:rebalancing';
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item || '')).filter(Boolean))];
}

function asExtras(value: unknown): RebalancingExtra[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((row) => {
      if (!row || typeof row !== 'object') return null;
      const extra = row as Partial<RebalancingExtra>;
      return {
        id: String(extra.id || newId('ext')),
        name: String(extra.name || ''),
        value: Math.max(0, parseAmount(extra.value))
      };
    })
    .filter((row): row is RebalancingExtra => Boolean(row));
}

export function parseRebalancingGroups(raw: unknown): RebalancingGroup[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((row, index) => {
      if (!row || typeof row !== 'object') return null;
      const group = row as Partial<RebalancingGroup>;
      return {
        id: String(group.id || newId('grp')),
        label: String(group.label || `Aset ${String.fromCharCode(65 + (index % 26))}`),
        color: String(group.color || REBALANCING_PALETTE[index % REBALANCING_PALETTE.length]),
        categoryIds: asStringArray(group.categoryIds),
        extras: asExtras(group.extras)
      };
    })
    .filter((row): row is RebalancingGroup => Boolean(row));
}

export function loadRebalancingGroups(userId?: string | null): RebalancingGroup[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const stored = localStorage.getItem(storageKey(userId));
    if (!stored) return [];
    return parseRebalancingGroups(JSON.parse(stored));
  } catch {
    return [];
  }
}

export function saveRebalancingGroups(groups: RebalancingGroup[], userId?: string | null): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(groups));
  } catch {
    // ignore quota / private mode
  }
}

export function overlappingCategoryIds(groups: RebalancingGroup[]): string[] {
  const counts = new Map<string, number>();
  for (const group of groups) {
    for (const categoryId of group.categoryIds) {
      const id = String(categoryId);
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  return [...counts.entries()].filter(([, count]) => count > 1).map(([id]) => id);
}

export function computeRebalancing(
  groups: RebalancingGroup[],
  assets: any[],
  categories: any[]
): {
  computed: RebalancingComputedGroup[];
  slices: RebalancingSlice[];
  total: number;
  overlapCategoryIds: string[];
} {
  const categoryNameById = new Map<string, string>(
    (Array.isArray(categories) ? categories : [])
      .filter((category) => category && typeof category.id !== 'undefined')
      .map((category) => [String(category.id), String(category.name || 'Kategori')])
  );

  const computed: RebalancingComputedGroup[] = (Array.isArray(groups) ? groups : []).map((group) => {
    const parts: RebalancingPart[] = [];

    for (const categoryId of group.categoryIds) {
      const value = categoryValueFromAssets(assets, categoryId);
      parts.push({
        kind: 'category',
        name: categoryNameById.get(String(categoryId)) || 'Kategori terhapus',
        value
      });
    }

    for (const extra of group.extras) {
      parts.push({
        kind: 'manual',
        name: extra.name.trim() || 'Data manual',
        value: Math.max(0, parseAmount(extra.value))
      });
    }

    const value = parts.reduce((sum, part) => sum + part.value, 0);
    return {
      ...group,
      parts,
      value,
      percent: 0
    };
  });

  const total = computed.reduce((sum, group) => sum + group.value, 0);
  for (const group of computed) {
    group.percent = total > 0 ? (group.value / total) * 100 : 0;
  }

  const slices = computed
    .filter((group) => group.value > 0)
    .map((group) => ({
      id: group.id,
      label: group.label.trim() || 'Tanpa label',
      color: group.color,
      value: group.value
    }));

  return {
    computed,
    slices,
    total,
    overlapCategoryIds: overlappingCategoryIds(groups)
  };
}
