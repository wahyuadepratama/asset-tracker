<script lang="ts">
  import { afterUpdate, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';
  import { donutInsideLabels } from '$lib/chart/donutInsideLabels';

  export let slices: { id?: string; label: string; color: string; value: number }[] = [];

  let pieCanvas: HTMLCanvasElement | null = null;
  let allocationChart: Chart<'doughnut'> | undefined;
  let lastSignature = '';

  $: safeSlices = (Array.isArray(slices) ? slices : []).filter((slice) => Number(slice?.value) > 0);
  $: filteredTotal = safeSlices.reduce((sum, slice) => sum + Number(slice.value || 0), 0);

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
    const labels = safeSlices.map((slice) => slice.label || 'Tanpa label');
    const data = safeSlices.map((slice) => Number(slice.value) || 0);
    const colors = safeSlices.map((slice) => slice.color);
    const signature = JSON.stringify({
      labels,
      data,
      colors,
      hasCanvas: Boolean(pieCanvas)
    });
    if (signature === lastSignature) return;
    lastSignature = signature;

    destroyChart();

    if (!pieCanvas || !labels.length || !data.length) {
      return;
    }

    allocationChart = new Chart<'doughnut'>(pieCanvas, {
      type: 'doughnut',
      plugins: [donutInsideLabels],
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: colors,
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
  <canvas bind:this={pieCanvas} class:donut-canvas--hidden={safeSlices.length === 0}></canvas>
  {#if safeSlices.length > 0}
    <div class="donut-center" aria-label="Total rebalancing">
      <span class="donut-center__label">Total</span>
      <strong class="donut-center__value">{formatCompact(filteredTotal)}</strong>
    </div>
  {:else}
    <p class="donut-empty">Buat label dulu. Donut muncul otomatis setelah ada nilai.</p>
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
