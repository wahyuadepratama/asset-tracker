<script context="module" lang="ts">
  export type AssetsViewState = {
    /** 'all' atau id kategori. */
    categoryId: string;
    query: string;
    hideZero: boolean;
    staleOnly: boolean;
    expanded: Record<string, boolean>;
  };

  export function createAssetsViewState(): AssetsViewState {
    return { categoryId: 'all', query: '', hideZero: false, staleOnly: false, expanded: {} };
  }
</script>

<script lang="ts">
  import Icon from '@iconify/svelte';
  import { CATEGORY_COLORS, assignSeriesColors } from '$lib/chart/theme';
  import AssetRow from '$lib/components/dashboard/AssetRow.svelte';
  import { BASE_CURRENCY, rateFor, type ExchangeRates } from '$lib/utils/exchange-rates';
  import { formatMoney } from '$lib/utils/format';

  export let categories: any[] = [];
  export let assets: any[] = [];
  export let historiesByAssetId: Record<string, any[]> = {};
  export let rates: ExchangeRates = {};
  export let state: AssetsViewState;
  export let deletingCategoryId = '';
  export let deletingAssetId = '';
  export let deletingHistoryId = '';

  export let onRecord: (assetIds: string[]) => void;
  export let onAddAsset: (categoryId?: string) => void;
  export let onAddCategory: () => void;
  export let onEditCategory: (category: any) => void;
  export let onDeleteCategory: (category: any) => void;
  export let onDeleteAsset: (asset: any) => void;
  export let onDeleteHistory: (history: any) => void;

  type Section = { category: any; assets: any[]; count: number; total: number; currency: string };

  $: allSections = buildSections(categories, assets, rates);
  $: colors = buildColors(allSections, rates);
  $: visibleSections = allSections.filter((section) => !state.hideZero || isCategoryVisible(section));
  $: if (state.categoryId !== 'all' && !visibleSections.some((section) => section.category.id === state.categoryId)) {
    state.categoryId = 'all';
  }
  $: needle = state.query.trim().toLowerCase();
  $: isFiltering = Boolean(needle) || state.staleOnly;
  $: shownSections = visibleSections
    .filter((section) => state.categoryId === 'all' || section.category.id === state.categoryId)
    .map((section) => ({ ...section, assets: section.assets.filter((asset) => matches(asset, needle, state)) }))
    .filter((section) => !isFiltering || section.assets.length > 0);
  $: staleIds = allSections.flatMap((section) =>
    section.assets.filter((asset) => asset.needs_update).map((asset) => String(asset.id))
  );

  function buildSections(categoryList: any[], assetList: any[], rateMap: ExchangeRates): Section[] {
    return categoryList.map((category) => {
      const items = assetList
        .filter((asset) => asset.category_id === category.id)
        .sort((a, b) => Number(b.needs_update) - Number(a.needs_update) || idrOf(b, rateMap) - idrOf(a, rateMap));
      const currencies = new Set(items.map((asset) => asset.currency));
      // Tanpa kurs, kategori satu mata uang tetap bisa ditampilkan dalam mata uang aslinya.
      const single = currencies.size === 1 ? items[0].currency : BASE_CURRENCY;
      const useNative = rateFor(single, rateMap) === null;
      return {
        category,
        assets: items,
        count: items.length,
        total: items.reduce((sum, asset) => sum + (useNative ? Number(asset.total_value) || 0 : idrOf(asset, rateMap)), 0),
        currency: useNative ? single : BASE_CURRENCY
      };
    });
  }

  /** Aturan warna sama dengan donut Statistik (urut nilai rupiah), jadi satu kategori warnanya konsisten. */
  function buildColors(sections: Section[], rateMap: ExchangeRates): Record<string, string> {
    const ranked = sections
      .map(({ category, assets: items }) => ({
        id: String(category.id),
        custom: category.color as string | undefined,
        value: items.reduce((sum, asset) => sum + Math.abs(idrOf(asset, rateMap)), 0)
      }))
      .sort((a, b) => b.value - a.value);
    const assigned = assignSeriesColors(ranked.map((item) => item.id), {}, CATEGORY_COLORS);
    return Object.fromEntries(ranked.map((item) => [item.id, item.custom || assigned[item.id]]));
  }

  function idrOf(asset: any, rateMap: ExchangeRates) {
    return (Number(asset.total_value) || 0) * (rateFor(asset.currency, rateMap) ?? 0);
  }

  function isForeign(asset: any) {
    return Boolean(asset.currency) && asset.currency !== BASE_CURRENCY;
  }

  function isCategoryVisible(section: Section) {
    return section.count === 0 || section.assets.some((asset) => asset.total_value > 0);
  }

  function matches(asset: any, search: string, filter: AssetsViewState) {
    if (filter.hideZero && !(asset.total_value > 0)) return false;
    if (filter.staleOnly && !asset.needs_update) return false;
    return !search || `${asset.name} ${asset.description ?? ''}`.toLowerCase().includes(search);
  }

  function selectCategory(event: MouseEvent, id: string) {
    state.categoryId = id;
    (event.currentTarget as HTMLElement).scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }

  function resetFilter() {
    state.query = '';
    state.staleOnly = false;
    state.hideZero = false;
  }
</script>

{#if staleIds.length > 0}
  <section class="reminder">
    <Icon icon="mdi:calendar-clock-outline" width="22" height="22" />
    <p class="reminder__text">
      <strong>{staleIds.length} aset</strong> belum diupdate bulan ini
    </p>
    <button type="button" class="ui-btn ui-btn--primary ui-btn--sm" on:click={() => onRecord(staleIds)}>
      Update semua
    </button>
  </section>
{/if}

{#if categories.length === 0}
  <section class="ui-card ui-empty">
    <Icon icon="mdi:folder-plus-outline" width="36" height="36" />
    <h2 class="ui-empty__title">Belum ada kategori</h2>
    <p class="ui-empty__text">Buat kategori dulu, misalnya "Tabungan" atau "Hutang", lalu tambahkan aset di dalamnya.</p>
    <button type="button" class="ui-btn ui-btn--primary" on:click={onAddCategory}>Tambah kategori</button>
  </section>
{:else}
  <div class="layout">
    <nav class="cats" aria-label="Kategori aset">
      <button
        type="button"
        class="cat"
        class:cat--active={state.categoryId === 'all'}
        aria-current={state.categoryId === 'all' ? 'true' : undefined}
        on:click={(event) => selectCategory(event, 'all')}
      >
        <span class="cat__name">Semua</span>
        <span class="cat__total">{assets.length} aset</span>
      </button>
      {#each visibleSections as section (section.category.id)}
        <button
          type="button"
          class="cat"
          class:cat--active={state.categoryId === section.category.id}
          aria-current={state.categoryId === section.category.id ? 'true' : undefined}
          on:click={(event) => selectCategory(event, section.category.id)}
        >
          <span class="cat__name">
            <span class="cat__dot" style={`background: ${colors[String(section.category.id)]}`}></span>{section.category.name}
          </span>
          <span class="cat__total ui-num">{formatMoney(section.total, section.currency)}</span>
        </button>
      {/each}
      <button type="button" class="cat cat--add" on:click={onAddCategory}>
        <Icon icon="mdi:plus" width="18" height="18" />
        Kategori
      </button>
    </nav>

    <div class="content">
      <div class="toolbar">
        <label class="search">
          <span class="ui-sr">Cari aset</span>
          <Icon icon="mdi:magnify" width="20" height="20" />
          <input class="ui-input" type="search" placeholder="Cari aset" bind:value={state.query} />
        </label>
        <div class="toolbar__chips">
          <button
            type="button"
            class="ui-chip"
            aria-pressed={state.staleOnly}
            on:click={() => (state.staleOnly = !state.staleOnly)}
          >
            Belum update
          </button>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={state.hideZero}
            on:click={() => (state.hideZero = !state.hideZero)}
          >
            Sembunyikan nilai 0
          </button>
        </div>
      </div>

      {#each shownSections as section (section.category.id)}
        <section
          class="ui-card group"
          style={`--cat-color: ${colors[String(section.category.id)]}`}
          aria-label={section.category.name}
        >
          <header class="group__head">
            <div class="group__title">
              <h2>
                {section.category.name}
                {#if section.category.is_liability}<span class="ui-badge ui-badge--danger">Hutang</span>{/if}
              </h2>
              <p class="ui-num">{formatMoney(section.total, section.currency)}</p>
            </div>
            <div class="group__actions">
              {#if section.count === 0}
                <button
                  type="button"
                  class="ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm"
                  aria-label={`Hapus kategori ${section.category.name}`}
                  disabled={!!deletingCategoryId}
                  aria-busy={deletingCategoryId === String(section.category.id)}
                  on:click={() => onDeleteCategory(section.category)}
                >
                  {#if deletingCategoryId === String(section.category.id)}
                    <span class="ui-spinner" aria-hidden="true"></span>
                  {:else}
                    <Icon icon="mdi:trash-can-outline" width="18" height="18" />
                  {/if}
                </button>
              {/if}
              <button
                type="button"
                class="ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm"
                aria-label={`Ubah kategori ${section.category.name}`}
                on:click={() => onEditCategory(section.category)}
              >
                <Icon icon="mdi:pencil-outline" width="18" height="18" />
              </button>
              <button
                type="button"
                class="ui-btn ui-btn--ghost ui-btn--sm"
                aria-label={`Tambah aset di ${section.category.name}`}
                on:click={() => onAddAsset(section.category.id)}
              >
                <Icon icon="mdi:plus" width="18" height="18" />
                Aset
              </button>
            </div>
            {#if state.categoryId !== 'all' && section.category.description}
              <p class="group__desc">{section.category.description}</p>
            {/if}
          </header>

          {#if section.assets.length > 0}
            <ul class="group__list">
              {#each section.assets as asset (asset.id)}
                <AssetRow
                  {asset}
                  idrValue={isForeign(asset) && rateFor(asset.currency, rates) !== null ? idrOf(asset, rates) : null}
                  histories={historiesByAssetId[String(asset.id)] ?? []}
                  expanded={Boolean(state.expanded[String(asset.id)])}
                  {deletingAssetId}
                  {deletingHistoryId}
                  onToggle={() => {
                    const id = String(asset.id);
                    state.expanded = { ...state.expanded, [id]: !state.expanded[id] };
                  }}
                  onRecord={() => onRecord([String(asset.id)])}
                  onDeleteAsset={() => onDeleteAsset(asset)}
                  {onDeleteHistory}
                />
              {/each}
            </ul>
          {:else}
            <p class="group__empty">
              {section.count > 0 ? 'Semua aset di sini disembunyikan karena nilainya 0.' : 'Belum ada aset di kategori ini.'}
            </p>
          {/if}
        </section>
      {:else}
        <section class="ui-card ui-empty">
          <h2 class="ui-empty__title">Tidak ada aset yang cocok</h2>
          <p class="ui-empty__text">Coba kata kunci lain atau hapus filter yang aktif.</p>
          <button type="button" class="ui-btn" on:click={resetFilter}>Hapus filter</button>
        </section>
      {/each}
    </div>
  </div>
{/if}

<style>
  .reminder {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.625rem 0.625rem 0.625rem 1rem;
    border: 1px solid var(--ui-warning-border);
    border-radius: var(--ui-radius);
    background: var(--ui-warning-soft);
    color: var(--ui-warning);
  }

  .reminder :global(svg) {
    flex-shrink: 0;
  }

  .reminder__text {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.4;
  }

  .layout,
  .content {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
  }

  /* Mobile & tablet: kategori jadi baris yang bisa digeser, menempel di bawah header. */
  .cats {
    position: sticky;
    top: var(--topbar-height, 3.5rem);
    z-index: 10;
    display: flex;
    gap: 0.5rem;
    margin: 0 calc(var(--page-gutter, 1rem) * -1);
    padding: 0.5rem var(--page-gutter, 1rem);
    background: var(--ui-bg);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }

  .cats::-webkit-scrollbar {
    display: none;
  }

  .cat {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 3.25rem;
    padding: 0.375rem 0.875rem;
    border: 1px solid var(--ui-border);
    border-radius: 0.75rem;
    background: var(--ui-surface);
    color: var(--ui-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: background-color 0.15s, border-color 0.15s;
    -webkit-tap-highlight-color: transparent;
  }

  .cat:focus-visible {
    outline: 2px solid var(--ui-primary);
    outline-offset: -2px;
  }

  .cat__name {
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1.4;
  }

  .cat__dot {
    display: inline-block;
    width: 0.5rem;
    height: 0.5rem;
    margin-right: 0.375rem;
    border-radius: 0.15rem;
  }

  .cat__total {
    font-size: 0.75rem;
    line-height: 1.4;
    color: var(--ui-text-3);
  }

  .cat--active {
    border-color: var(--ui-primary);
    background: var(--ui-primary-soft);
    color: var(--ui-primary-ink);
  }

  .cat--active .cat__total {
    color: var(--ui-primary-ink);
  }

  .cat--add {
    flex-direction: row;
    align-items: center;
    gap: 0.25rem;
    border-style: dashed;
    border-color: var(--ui-border-strong);
    background: transparent;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--ui-text-2);
  }

  .toolbar {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .toolbar__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .search {
    position: relative;
    display: block;
    flex: 1;
  }

  .search :global(svg) {
    position: absolute;
    top: 50%;
    left: 0.75rem;
    transform: translateY(-50%);
    color: var(--ui-text-3);
    pointer-events: none;
  }

  .search .ui-input {
    padding-left: 2.5rem;
    border-color: var(--ui-border);
  }

  .group {
    padding: 0;
    overflow: hidden;
  }

  .group__head {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.25rem 0.5rem;
    padding: 0.75rem 0.5rem 0.75rem 1rem;
    border-bottom: 1px solid color-mix(in srgb, var(--cat-color) 30%, white);
    background: color-mix(in srgb, var(--cat-color) 16%, white);
    box-shadow: inset 0.3125rem 0 0 var(--cat-color);
  }

  .group__title h2 {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.35;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }

  .group__title p {
    margin: 0.0625rem 0 0;
    font-size: 0.8125rem;
    color: var(--ui-text-2);
  }

  .group__actions {
    display: flex;
    align-items: center;
  }

  .group__actions .ui-btn:not(.ui-btn--icon) {
    gap: 0.125rem;
    padding: 0 0.625rem;
    color: var(--ui-primary-ink);
  }

  .group__desc {
    grid-column: 1 / -1;
    margin: 0;
    padding-right: 0.5rem;
    font-size: 0.8125rem;
    line-height: 1.5;
    color: var(--ui-text-2);
  }

  .group__list {
    container-type: inline-size;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .group__list > :global(li + li) {
    border-top: 1px solid var(--ui-border);
  }

  .group__empty {
    margin: 0;
    padding: 1.25rem 1rem;
    font-size: 0.875rem;
    color: var(--ui-text-3);
  }

  @media (min-width: 720px) {
    .toolbar {
      flex-direction: row;
      align-items: center;
    }

    .toolbar__chips {
      flex-wrap: nowrap;
    }

    .group__head {
      padding: 0.875rem 0.75rem 0.875rem 1.25rem;
    }

    .group__empty {
      padding: 1.25rem;
    }
  }

  @media (min-width: 1024px) {
    .layout {
      display: grid;
      grid-template-columns: 15rem minmax(0, 1fr);
      align-items: start;
      gap: 1.25rem;
    }

    .cats {
      top: calc(var(--topbar-height, 4.5rem) + 0.5rem);
      flex-direction: column;
      gap: 0.125rem;
      max-height: calc(100dvh - var(--topbar-height, 4.5rem) - 1.5rem);
      margin: 0;
      padding: 0.5rem;
      border: 1px solid var(--ui-border);
      border-radius: var(--ui-radius);
      background: var(--ui-surface);
      overflow: hidden auto;
    }

    .cat {
      border-color: transparent;
      border-radius: var(--ui-radius-sm);
    }

    .cat:hover {
      background: var(--ui-surface-2);
    }

    .cat--active,
    .cat--active:hover {
      border-color: transparent;
      background: var(--ui-primary-soft);
    }

    .cat--add {
      min-height: 2.75rem;
      margin-top: 0.25rem;
    }
  }
</style>
