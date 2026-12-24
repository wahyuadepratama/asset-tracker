<script context="module" lang="ts">
  import type { TrendGroupBy, TrendRange } from '$lib/utils/trend';

  export type StatisticsViewState = {
    categoryId: string;
    range: TrendRange;
    startYear: number;
    endYear: number;
    groupBy: TrendGroupBy;
    allocation: 'all' | 'assets' | 'debt';
    customGroupBy: 'asset' | 'category';
    excludedIds: string[];
  };

  export function createStatisticsViewState(): StatisticsViewState {
    const year = new Date().getFullYear();
    return {
      categoryId: 'all',
      range: '12m',
      startYear: year - 1,
      endYear: year,
      groupBy: 'mom',
      allocation: 'all',
      customGroupBy: 'asset',
      excludedIds: []
    };
  }
</script>

<script lang="ts">
  import Icon from '@iconify/svelte';
  import AllocationDonut, { type DonutSlice } from '$lib/components/AllocationDonut.svelte';
  import TrendChart from '$lib/components/TrendChart.svelte';
  import Segmented from '$lib/components/ui/Segmented.svelte';
  import { CATEGORY_COLORS, SERIES_COLORS, assignSeriesColors } from '$lib/chart/theme';
  import { buildCarryForwardChartData } from '$lib/utils/asset-carry-forward';
  import { TREND_RANGES, buildTrend, resolveRangeYears, type TrendPoint } from '$lib/utils/trend';
  import { formatCompact, formatMoney, formatNumber, formatPercent } from '$lib/utils/format';

  export let categories: any[] = [];
  export let assets: any[] = [];
  export let assetHistory: any[] = [];
  export let state: StatisticsViewState;

  let filterOpen = false;

  $: currentYear = new Date().getFullYear();
  $: firstYear = assetHistory.reduce((min, row) => Math.min(min, Number(row.year) || min), currentYear);
  $: yearOptions = Array.from({ length: currentYear - firstYear + 1 }, (_, i) => currentYear - i);
  $: if (state.categoryId !== 'all' && !categories.some((category) => category.id === state.categoryId)) {
    state.categoryId = 'all';
  }

  $: years = resolveRangeYears(state.range, firstYear, state);
  $: chartData = buildCarryForwardChartData({
    assets: assets as any,
    categories: categories as any,
    history: assetHistory,
    startYear: Math.max(years.startYear, firstYear),
    endYear: years.endYear,
    categoryId: state.categoryId
  });
  $: valueTrend = buildTrend(chartData, 'total_assets', state.groupBy, state.range);
  $: unitTrend = state.categoryId === 'all' ? [] : buildTrend(chartData, 'total_unit_assets', state.groupBy, state.range);
  $: summary = summarize(valueTrend);
  $: selectedCategory = categories.find((category) => category.id === state.categoryId) ?? null;

  // Urutan warna ditentukan dari seluruh data, jadi kategori yang sama selalu berwarna sama di kedua donut.
  $: categorySlices = buildCategorySlices(categories, assets);
  $: allocationSlices = buildAllocation(state.allocation, categorySlices);

  let assetColors: Record<string, string> = {};
  $: customSlices = buildCustomSlices(state, assets, categories, categorySlices);
  $: customTotal = customSlices.reduce((sum, slice) => sum + slice.value, 0);

  function summarize(points: TrendPoint[]) {
    if (!points.length) return null;
    const first = points[0];
    const last = points[points.length - 1];
    const change = last.value - first.value;
    return { last, first, change, percent: first.value ? (change / first.value) * 100 : null, hasRange: points.length > 1 };
  }

  function amountOf(asset: any) {
    return Math.abs(Number(asset.total_value) || 0);
  }

  function buildCategorySlices(categoryList: any[], assetList: any[]) {
    const slices = categoryList
      .map((category) => ({
        id: String(category.id),
        label: String(category.name),
        isLiability: Boolean(category.is_liability),
        customColor: category.color as string | undefined,
        value: assetList
          .filter((asset) => asset.category_id === category.id)
          .reduce((sum, asset) => sum + amountOf(asset), 0)
      }))
      .filter((slice) => slice.value > 0)
      .sort((a, b) => b.value - a.value);
    const colors = assignSeriesColors(slices.map((slice) => slice.id), {}, CATEGORY_COLORS);
    return slices.map((slice) => ({ ...slice, color: slice.customColor || colors[slice.id] }));
  }

  function buildAllocation(mode: StatisticsViewState['allocation'], slices: typeof categorySlices): DonutSlice[] {
    if (mode === 'all') return slices;
    if (mode === 'assets') return slices.filter((slice) => !slice.isLiability);
    const sum = (debt: boolean) =>
      slices.filter((slice) => slice.isLiability === debt).reduce((total, slice) => total + slice.value, 0);
    return [
      { id: 'assets', label: 'Aset', color: SERIES_COLORS[0], value: sum(false) },
      { id: 'debt', label: 'Hutang', color: SERIES_COLORS[7], value: sum(true) }
    ];
  }

  function buildCustomSlices(
    view: StatisticsViewState,
    assetList: any[],
    categoryList: any[],
    allCategorySlices: typeof categorySlices
  ): DonutSlice[] {
    const excluded = new Set(view.excludedIds);
    const included = assetList.filter((asset) => !excluded.has(String(asset.id)) && amountOf(asset) > 0);

    if (view.customGroupBy === 'category') {
      const colorById = Object.fromEntries(allCategorySlices.map((slice) => [slice.id, slice.color]));
      return buildCategorySlices(categoryList, included).map((slice) => ({ ...slice, color: colorById[slice.id] }));
    }

    const sorted = [...included].sort((a, b) => amountOf(b) - amountOf(a));
    assetColors = assignSeriesColors(sorted.map((asset) => String(asset.id)), assetColors);
    return sorted.map((asset) => ({
      id: String(asset.id),
      label: String(asset.name || 'Aset'),
      color: assetColors[String(asset.id)],
      value: amountOf(asset)
    }));
  }

  function toggleExcluded(assetId: string) {
    const id = String(assetId);
    state.excludedIds = state.excludedIds.includes(id)
      ? state.excludedIds.filter((item) => item !== id)
      : [...state.excludedIds, id];
  }

  function handleGroupByChange(groupBy: string) {
    // Mode tahunan butuh lebih dari satu tahun supaya ada yang bisa dibandingkan.
    if (groupBy === 'yoy' && (state.range === '12m' || state.range === 'ytd')) state.range = 'all';
  }
</script>

<section class="ui-card">
  <div class="ui-card__head">
    <div>
      <h2 class="ui-card__title">
        {selectedCategory ? `Pertumbuhan ${selectedCategory.name}` : 'Pertumbuhan aset'}
      </h2>
      <p class="ui-card__hint">{selectedCategory ? 'Nilai total kategori' : 'Total semua aset, tanpa hutang'}</p>
    </div>
    {#if summary}
      <div class="figure">
        <strong class="ui-num">{formatMoney(summary.last.value)}</strong>
        {#if summary.hasRange}
          <span class="ui-num">
            {summary.change >= 0 ? '+' : '-'}{formatCompact(Math.abs(summary.change))}{summary.percent !== null
              ? ` (${summary.change >= 0 ? '+' : '-'}${formatPercent(Math.abs(summary.percent))})`
              : ''} sejak {summary.first.label}
          </span>
        {/if}
      </div>
    {/if}
  </div>

  <div class="filters">
    <label class="filters__field">
      <span class="ui-sr">Kategori</span>
      <select class="ui-input" bind:value={state.categoryId}>
        <option value="all">Semua kategori</option>
        {#each categories as category (category.id)}
          <option value={category.id}>{category.name}</option>
        {/each}
      </select>
    </label>
    <label class="filters__field">
      <span class="ui-sr">Periode</span>
      <select class="ui-input" bind:value={state.range}>
        {#each TREND_RANGES as option}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
    </label>
    {#if state.range === 'custom'}
      <label class="filters__field">
        <span class="ui-sr">Dari tahun</span>
        <select class="ui-input" bind:value={state.startYear}>
          {#each yearOptions as year}<option value={year}>Dari {year}</option>{/each}
        </select>
      </label>
      <label class="filters__field">
        <span class="ui-sr">Sampai tahun</span>
        <select class="ui-input" bind:value={state.endYear}>
          {#each yearOptions as year}<option value={year}>Sampai {year}</option>{/each}
        </select>
      </label>
    {/if}
    <div class="filters__group">
      <Segmented
        label="Kelompokkan per"
        options={[
          { value: 'mom', label: 'Bulanan' },
          { value: 'yoy', label: 'Tahunan' }
        ]}
        bind:value={state.groupBy}
        onChange={handleGroupByChange}
      />
    </div>
  </div>

  {#if valueTrend.length > 0}
    <TrendChart points={valueTrend} name="nilai aset" formatAxis={formatCompact} formatValue={(value) => formatMoney(value)} />
  {:else}
    <div class="ui-empty">
      <Icon icon="mdi:chart-line" width="36" height="36" />
      <h3 class="ui-empty__title">Belum ada data</h3>
      <p class="ui-empty__text">Tidak ada catatan nilai pada kategori atau periode ini. Coba pilih periode lain.</p>
    </div>
  {/if}
</section>

{#if unitTrend.length > 0}
  <section class="ui-card">
    <div class="ui-card__head">
      <div>
        <h2 class="ui-card__title">Jumlah unit</h2>
        <p class="ui-card__hint">Total unit yang dimiliki di {selectedCategory?.name}, mis. gram, lot, atau koin</p>
      </div>
    </div>
    <TrendChart
      points={unitTrend}
      name="jumlah unit"
      color="#00866c"
      formatAxis={(value) => formatNumber(value, 4)}
      formatValue={(value) => `${formatNumber(value, 4)} unit`}
    />
  </section>
{/if}

<div class="donuts">
  <section class="ui-card">
    <div class="ui-card__head">
      <div>
        <h2 class="ui-card__title">Alokasi per kategori</h2>
        <p class="ui-card__hint">Berdasarkan nilai terbaru</p>
      </div>
    </div>
    <div class="donuts__control">
      <Segmented
        label="Cakupan alokasi"
        options={[
          { value: 'all', label: 'Semua' },
          { value: 'assets', label: 'Tanpa hutang' },
          { value: 'debt', label: 'Aset vs hutang' }
        ]}
        bind:value={state.allocation}
      />
    </div>
    <AllocationDonut slices={allocationSlices} />
  </section>

  <section class="ui-card">
    <div class="ui-card__head">
      <div>
        <h2 class="ui-card__title">Alokasi kustom</h2>
        <p class="ui-card__hint">Pilih sendiri aset yang mau dibandingkan</p>
      </div>
    </div>
    <div class="donuts__control">
      <Segmented
        label="Kelompokkan alokasi kustom"
        options={[
          { value: 'asset', label: 'Per aset' },
          { value: 'category', label: 'Per kategori' }
        ]}
        bind:value={state.customGroupBy}
      />
      <button
        type="button"
        class="ui-btn"
        aria-expanded={filterOpen}
        aria-controls="custom-filter"
        on:click={() => (filterOpen = !filterOpen)}
      >
        <Icon icon="mdi:tune-variant" width="18" height="18" />
        Pilih aset
        {#if state.excludedIds.length > 0}
          <span class="ui-badge">{state.excludedIds.length} disembunyikan</span>
        {/if}
      </button>
    </div>

    <div class="picker" id="custom-filter" hidden={!filterOpen}>
      <div class="picker__head">
        <p class="ui-help">Ketuk aset untuk menampilkan atau menyembunyikannya.</p>
        {#if state.excludedIds.length > 0}
          <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" on:click={() => (state.excludedIds = [])}>
            Tampilkan semua
          </button>
        {/if}
      </div>
      {#each categories as category (category.id)}
        {@const options = assets.filter((asset) => asset.category_id === category.id)}
        {#if options.length > 0}
          <fieldset class="picker__group">
            <legend>{category.name}</legend>
            <div class="picker__chips">
              {#each options as asset (asset.id)}
                {@const shown = !state.excludedIds.includes(String(asset.id))}
                <button type="button" class="ui-chip" aria-pressed={shown} on:click={() => toggleExcluded(asset.id)}>
                  <Icon icon={shown ? 'mdi:check' : 'mdi:eye-off-outline'} width="16" height="16" />
                  {asset.name}
                </button>
              {/each}
            </div>
          </fieldset>
        {/if}
      {/each}
    </div>

    <AllocationDonut
      slices={customSlices}
      emptyText={customTotal === 0 && state.excludedIds.length > 0
        ? 'Semua aset disembunyikan. Tampilkan minimal satu lewat "Pilih aset".'
        : 'Belum ada data alokasi.'}
    />
  </section>
</div>

<style>
  .figure {
    display: flex;
    flex-direction: column;
    font-size: 0.8125rem;
    line-height: 1.5;
    color: var(--ui-text-3);
  }

  .figure strong {
    font-size: 1.125rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--ui-text);
  }

  .filters {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  .filters__field {
    min-width: 0;
  }

  .filters__field .ui-input {
    font-size: 0.875rem;
  }

  .filters__group {
    grid-column: 1 / -1;
  }

  .donuts {
    display: grid;
    gap: 1rem;
    align-items: start;
  }

  .donuts > section {
    min-width: 0;
  }

  .donuts__control {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  .donuts__control > :global(fieldset) {
    flex: 1 1 14rem;
  }

  .donuts__control > .ui-btn {
    flex: 1 1 auto;
  }

  .picker {
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
    margin-bottom: 1.25rem;
    padding: 0.875rem;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-surface-2);
  }

  .picker[hidden] {
    display: none;
  }

  .picker__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .picker__group {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: none;
  }

  .picker__group legend {
    margin-bottom: 0.375rem;
    padding: 0;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--ui-text-2);
  }

  .picker__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }

  .picker__chips .ui-chip {
    max-width: 100%;
    white-space: normal;
    text-align: left;
  }

  .picker__chips .ui-chip[aria-pressed='false'] {
    color: var(--ui-text-3);
  }

  @media (min-width: 720px) {
    .figure {
      align-items: flex-end;
      text-align: right;
    }

    .filters {
      display: flex;
      flex-wrap: wrap;
    }

    .filters__field {
      flex: 0 1 13rem;
    }

    .filters__group {
      margin-left: auto;
    }
  }

  @media (min-width: 1024px) {
    .donuts {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1.25rem;
    }
  }
</style>
