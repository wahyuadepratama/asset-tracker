<script context="module" lang="ts">
  import type { CompoundingInput } from '$lib/utils/compounding-projection';
  import type { CompoundingHistoryEstimate } from '$lib/utils/compounding-estimate';

  export type CompoundingViewState = {
    input: CompoundingInput;
    sourceCategoryId: string;
    sourceId: string;
    estimate: CompoundingHistoryEstimate | null;
    estimateError: string;
  };

  export function createCompoundingViewState(): CompoundingViewState {
    return {
      input: { initialAmount: 10_000_000, monthlyContribution: 1_000_000, annualRate: 12, years: 10, perYear: 12 },
      sourceCategoryId: 'all',
      sourceId: '',
      estimate: null,
      estimateError: ''
    };
  }
</script>

<script lang="ts">
  import Icon from '@iconify/svelte';
  import CompoundingGrowthChart from '$lib/components/CompoundingGrowthChart.svelte';
  import MoneyInput from '$lib/components/ui/MoneyInput.svelte';
  import { estimateCompoundingFromCategory } from '$lib/utils/compounding-estimate';
  import { projectCompounding } from '$lib/utils/compounding-projection';
  import { showToast } from '$lib/stores/toast';
  import { formatMoney, formatPercent } from '$lib/utils/format';

  export let categories: any[] = [];
  export let assets: any[] = [];
  export let assetHistory: any[] = [];
  export let totalAssets = 0;
  export let netWorth = 0;
  export let state: CompoundingViewState;

  type SourceOption = { id: string; name: string; value: number };

  $: points = projectCompounding(state.input);
  $: result = points[points.length - 1];

  $: sources = buildSources(state.sourceCategoryId, categories, assets, totalAssets, netWorth);
  $: if (!sources.some((source) => source.id === state.sourceId)) state.sourceId = sources[0]?.id ?? '';

  function buildSources(
    categoryId: string,
    categoryList: any[],
    assetList: any[],
    assetTotal: number,
    worth: number
  ): SourceOption[] {
    if (categoryId === 'all') {
      return [
        { id: 'total-assets', name: 'Total aset', value: assetTotal },
        { id: 'net-worth', name: 'Net worth', value: worth }
      ];
    }
    const category = categoryList.find((item) => item.id === categoryId);
    const items = assetList
      .filter((asset) => asset.category_id === categoryId && Number(asset.total_value) > 0)
      .map((asset) => ({ id: `asset:${asset.id}`, name: String(asset.name), value: Number(asset.total_value) }));
    if (!category || !items.length) return [];
    const total = items.reduce((sum, item) => sum + item.value, 0);
    return [{ id: `category-total:${categoryId}`, name: `Total ${category.name}`, value: total }, ...items];
  }

  function applySource() {
    const source = sources.find((item) => item.id === state.sourceId);
    if (!source) return;
    state.input.initialAmount = Math.max(0, Math.round(source.value));
    showToast(`Modal awal diisi ${formatMoney(state.input.initialAmount)}`);
  }

  function clearEstimate() {
    state.estimate = null;
    state.estimateError = '';
  }

  function applyHistoryAverage() {
    clearEstimate();
    const estimate = estimateCompoundingFromCategory({
      categoryId: state.sourceCategoryId,
      assets: assets as any,
      history: assetHistory
    });
    if (!estimate) {
      state.estimateError = 'Riwayat kategori ini belum cukup untuk menghitung rata-rata.';
      return;
    }
    state.input.monthlyContribution = estimate.monthlyContribution;
    state.input.annualRate = estimate.annualRate;
    state.estimate = estimate;
  }
</script>

<div class="layout">
  <div class="stack">
    <section class="ui-card inputs">
      <h2 class="ui-card__title heading">Asumsi</h2>
      <div class="ui-form">
        <div class="ui-field">
          <label class="ui-label" for="sim-initial">Modal awal</label>
          <span class="ui-affix ui-affix--pre">
            <span class="ui-affix__pre" aria-hidden="true">Rp</span>
            <MoneyInput id="sim-initial" bind:value={state.input.initialAmount} />
          </span>
        </div>
        <div class="ui-field">
          <label class="ui-label" for="sim-monthly">Setoran per bulan</label>
          <span class="ui-affix ui-affix--pre">
            <span class="ui-affix__pre" aria-hidden="true">Rp</span>
            <MoneyInput id="sim-monthly" bind:value={state.input.monthlyContribution} />
          </span>
        </div>
        <div class="ui-row-2">
          <div class="ui-field">
            <label class="ui-label" for="sim-rate">Bunga per tahun</label>
            <span class="ui-affix ui-affix--post">
              <input id="sim-rate" class="ui-input ui-num" type="number" inputmode="decimal" min="0" step="0.1" bind:value={state.input.annualRate} />
              <span class="ui-affix__post" aria-hidden="true">%</span>
            </span>
          </div>
          <div class="ui-field">
            <label class="ui-label" for="sim-years">Jangka waktu</label>
            <span class="ui-affix ui-affix--post">
              <input id="sim-years" class="ui-input ui-num" type="number" inputmode="numeric" min="1" max="60" step="1" bind:value={state.input.years} />
              <span class="ui-affix__post" aria-hidden="true">tahun</span>
            </span>
          </div>
        </div>
        <div class="ui-field">
          <label class="ui-label" for="sim-frequency">Bunga dihitung setiap</label>
          <select id="sim-frequency" class="ui-input" bind:value={state.input.perYear}>
            <option value={1}>Tahun (1x setahun)</option>
            <option value={2}>Semester (2x setahun)</option>
            <option value={4}>Kuartal (4x setahun)</option>
            <option value={12}>Bulan (12x setahun)</option>
            <option value={365}>Hari (365x setahun)</option>
          </select>
          <p class="ui-help">Setoran diasumsikan masuk di akhir bulan. Jangka waktu maksimal 60 tahun.</p>
        </div>
      </div>
    </section>

    <section class="ui-card sources">
      <h2 class="ui-card__title">Isi dari data aset</h2>
      <p class="ui-card__hint heading">Pakai angka portofolio Anda sebagai modal awal.</p>
      <div class="ui-form">
        <div class="ui-field">
          <label class="ui-label" for="sim-category">Kategori</label>
          <select id="sim-category" class="ui-input" bind:value={state.sourceCategoryId} on:change={clearEstimate}>
            <option value="all">Semua kategori</option>
            {#each categories as category (category.id)}
              <option value={category.id}>{category.name}</option>
            {/each}
          </select>
        </div>
        <div class="ui-field">
          <label class="ui-label" for="sim-source">Sumber nilai</label>
          <div class="source">
            <select id="sim-source" class="ui-input" bind:value={state.sourceId} disabled={sources.length === 0}>
              {#each sources as source (source.id)}
                <option value={source.id}>{source.name} ({formatMoney(source.value)})</option>
              {:else}
                <option value="">Belum ada aset di kategori ini</option>
              {/each}
            </select>
            <button type="button" class="ui-btn ui-btn--soft" on:click={applySource} disabled={sources.length === 0}>Pakai</button>
          </div>
        </div>
        <div class="ui-field">
          <button type="button" class="ui-btn ui-btn--block" on:click={applyHistoryAverage} disabled={state.sourceCategoryId === 'all'}>
            <Icon icon="mdi:chart-timeline-variant" width="18" height="18" />
            Hitung rata-rata setoran &amp; bunga
          </button>
          {#if state.sourceCategoryId === 'all'}
            <p class="ui-help">Pilih satu kategori untuk menghitung rata-rata dari riwayatnya.</p>
          {/if}
        </div>

        {#if state.estimateError}
          <p class="ui-notice ui-notice--warn" role="status">{state.estimateError}</p>
        {:else if state.estimate}
          <p class="ui-notice" role="status">
            Setoran <strong>{formatMoney(state.estimate.monthlyContribution)}</strong> per bulan dan bunga
            <strong>{formatPercent(state.estimate.annualRate, 2)}</strong> per tahun sudah dipakai. Dihitung dari
            {state.estimate.sampleMonths} bulan riwayat, berdasarkan perubahan
            {state.estimate.method === 'price' ? 'harga unit' : 'saldo kategori'}.
          </p>
        {/if}
      </div>
    </section>
  </div>

  <section class="ui-card result">
    <div class="ui-fit">
      <p class="result__label">Nilai akhir setelah {(points.length - 1) / 12} tahun</p>
      <p class="result__value ui-fit__lg ui-num" style={`--chars: ${formatMoney(result.balance).length}`}>
        {formatMoney(result.balance)}
      </p>
      <dl class="result__split">
        <div>
          <dt>Total setoran</dt>
          <dd class="ui-fit__sm ui-num" style={`--chars: ${formatMoney(result.contribution).length}`}>
            {formatMoney(result.contribution)}
          </dd>
        </div>
        <div>
          <dt>Bunga terkumpul</dt>
          <dd class="ui-fit__sm ui-num" style={`--chars: ${formatMoney(result.interest).length}`}>
            {formatMoney(result.interest)}
          </dd>
        </div>
      </dl>
    </div>
    <CompoundingGrowthChart {points} />
  </section>
</div>

<style>
  .layout,
  .stack {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
  }

  .heading {
    margin-bottom: 1rem;
  }

  .source {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.5rem;
  }

  .result__label,
  .result dt {
    margin: 0;
    font-size: 0.8125rem;
    color: var(--ui-text-3);
  }

  .result__value {
    margin: 0.125rem 0 1rem;
  }

  .result__split {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    margin: 0 0 1.25rem;
    padding: 1rem 0;
    border: solid var(--ui-border);
    border-width: 1px 0;
  }

  .result dd {
    margin: 0.125rem 0 0;
  }

  /* Mobile: hasil langsung di bawah asumsi, sumber data paling akhir. */
  @media (max-width: 1023px) {
    .stack {
      display: contents;
    }

    .result {
      order: 1;
    }

    .sources {
      order: 2;
    }
  }

  @media (min-width: 1024px) {
    .layout {
      display: grid;
      grid-template-columns: 22rem minmax(0, 1fr);
      align-items: start;
      gap: 1.25rem;
    }

    .result {
      position: sticky;
      top: calc(var(--topbar-height, 4.5rem) + 0.5rem);
      padding: 1.5rem;
    }
  }
</style>
