<script lang="ts">
  import { afterUpdate, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';
  import { donutInsideLabels } from '$lib/chart/donutInsideLabels';

  export let assets: any[] = [];
  export let assetCategories: any[] = [];
  export let excludeAssetIds: string[] = [];
  /** asset = slice per aset, category = slice per kategori (sum aset) */
  export let groupBy: 'asset' | 'category' = 'asset';

  let pieCanvas: HTMLCanvasElement | null = null;
  let allocationChart: Chart<'doughnut'> | undefined;
  let lastSignature = '';

  const palette = [
    '#2563eb', '#f59e42', '#e5322d', '#48b774', '#8b5cf6', '#eab308', '#ef4444', '#06b6d4',
    '#7c3aed', '#fde047', '#f472b6', '#10b981', '#57534e'
  ];

  function parseValue(asset: any): number {
    if (!asset) return 0;
    if (typeof asset.total_value === 'string') {
      return parseFloat(asset.total_value.replace(/,/g, '')) || 0;
    }
    if (typeof asset.total_value === 'number') {
      return asset.total_value || 0;
    }
    if (typeof asset.value === 'string') {
      return parseFloat(asset.value.replace(/,/g, '')) || 0;
    }
    if (typeof asset.value === 'number') {
      return asset.value || 0;
    }
    return 0;
  }

  function getDonutData(
    assetList: any[],
    categories: any[],
    excludedIds: string[],
    mode: 'asset' | 'category'
  ) {
    const labels: string[] = [];
    const data: number[] = [];
    const backgroundColor: string[] = [];
    const excluded = new Set((excludedIds || []).map((id) => String(id)));
    const categoryById = Array.isArray(categories)
      ? Object.fromEntries(
          categories
            .filter((category) => category && typeof category.id !== 'undefined')
            .map((category) => [category.id, category])
        )
      : {};

    if (!Array.isArray(assetList)) {
      return { labels, data, backgroundColor };
    }

    if (mode === 'category') {
      const totals = new Map<string, number>();
      assetList.forEach((asset) => {
        if (!asset || excluded.has(String(asset.id))) return;
        const value = Math.abs(parseValue(asset));
        if (!value) return;
        const catId = String(asset.category_id ?? '');
        totals.set(catId, (totals.get(catId) || 0) + value);
      });

      (Array.isArray(categories) ? categories : []).forEach((category, idx) => {
        if (!category || typeof category.id === 'undefined') return;
        const total = totals.get(String(category.id)) || 0;
        if (!total) return;
        labels.push(category.name || 'Kategori');
        backgroundColor.push(category.color || palette[idx % palette.length]);
        data.push(total);
      });

      // aset tanpa kategori terdaftar
      for (const [catId, total] of totals) {
        if (!catId || categoryById[catId] || !total) continue;
        labels.push('Lainnya');
        backgroundColor.push(palette[labels.length % palette.length]);
        data.push(total);
      }

      return { labels, data, backgroundColor };
    }

    assetList.forEach((asset, idx) => {
      if (!asset || excluded.has(String(asset.id))) return;
      const value = Math.abs(parseValue(asset));
      if (!value) return;
      const category = categoryById[asset.category_id];
      labels.push(asset.name || category?.name || 'Aset');
      backgroundColor.push(category?.color || palette[idx % palette.length]);
      data.push(value);
    });

    return { labels, data, backgroundColor };
  }

  $: donutData = getDonutData(assets, assetCategories, excludeAssetIds, groupBy);
  $: filteredTotal = donutData.data.reduce((sum, value) => sum + Number(value || 0), 0);

  function formatCompact(value: number): string {
    const abs = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    if (abs >= 1_000_000_000) return sign + (abs / 1_000_000_000).toFixed(2) + 'B';
    if (abs >= 1_000_000) return sign + (abs / 1_000_000).toFixed(2) + 'M';
    if (abs >= 1_000) return sign + (abs / 1_000).toFixed(2) + 'K';
    return sign + abs.toFixed(2);
  }

  function destroyChart() {
    allocationChart?.destroy();
    allocationChart = undefined;
  }

  function renderDonut() {
    const signature = JSON.stringify({
      mode: groupBy,
      labels: donutData.labels,
      data: donutData.data,
      colors: donutData.backgroundColor,
      hasCanvas: Boolean(pieCanvas)
    });
    if (signature === lastSignature) return;
    lastSignature = signature;

    destroyChart();

    if (!pieCanvas || !donutData.labels.length || !donutData.data.length) {
      return;
    }

    allocationChart = new Chart<'doughnut'>(pieCanvas, {
      type: 'doughnut',
      plugins: [donutInsideLabels],
      data: {
        labels: donutData.labels,
        datasets: [
          {
            data: donutData.data,
            backgroundColor: donutData.backgroundColor,
            borderWidth: 2,
            borderColor: '#fff'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        cutout: '58%',
        plugins: {
          legend: { display: false },
          title: { display: false },
          tooltip: {
            callbacks: {
              label(context) {
                const name = context.label || '';
                const value = Number(context.parsed) || 0;
                const datasetData = Array.isArray(context.dataset.data) ? context.dataset.data : [];
                const total = (datasetData as number[]).reduce((a, b) => a + Number(b || 0), 0);
                const percent = total > 0 ? ((value / total) * 100).toFixed(2) : '0.00';
                return `${name}: ${value.toLocaleString('id-ID')} (${percent}%)`;
              }
            }
          }
        }
      }
    });
  }

  afterUpdate(() => {
    renderDonut();
  });

  onDestroy(() => {
    destroyChart();
  });
</script>

<div class="donut-wrap">
  <canvas bind:this={pieCanvas} class:donut-canvas--hidden={donutData.data.length === 0}></canvas>
  {#if donutData.data.length > 0}
    <div class="donut-center" aria-label="Total aset terfilter">
      <span class="donut-center__label">Total</span>
      <strong class="donut-center__value">{formatCompact(filteredTotal)}</strong>
    </div>
  {:else}
    <p class="donut-empty">Belum ada data untuk chart kustom.</p>
  {/if}
</div>

<style>
  .donut-wrap {
    width: 100%;
    max-width: 420px;
    margin: 0 auto;
    padding: 0.5rem 0;
    position: relative;
  }

  .donut-center {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    text-align: center;
    line-height: 1.1;
  }

  .donut-center__label {
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #94a3b8;
  }

  .donut-center__value {
    margin-top: 0.12rem;
    font-size: 1.05rem;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }

  .donut-canvas--hidden {
    position: absolute;
    opacity: 0;
    pointer-events: none;
    width: 1px;
    height: 1px;
  }

  .donut-empty {
    margin: 0;
    text-align: center;
    color: #64748b;
    padding: 2rem 1rem;
  }
</style>
