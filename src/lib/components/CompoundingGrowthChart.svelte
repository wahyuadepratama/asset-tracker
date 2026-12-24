<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Chart from 'chart.js/auto';
  import { CHART_FONT, CHART_GRID, CHART_INK, crosshair, tooltipStyle } from '$lib/chart/theme';
  import { formatCompact, formatMoney } from '$lib/utils/format';
  import type { CompoundingPoint } from '$lib/utils/compounding-projection';

  export let points: CompoundingPoint[] = [];

  let canvasEl: HTMLCanvasElement;
  let chart: Chart<'line'> | undefined;

  function render(data: CompoundingPoint[]) {
    if (!canvasEl) return;
    const labels = data.map((point) => String(point.month));
    const balances = data.map((point) => point.balance);
    const contributions = data.map((point) => point.contribution);

    if (chart) {
      chart.data.labels = labels;
      chart.data.datasets[0].data = balances;
      chart.data.datasets[1].data = contributions;
      chart.update();
      return;
    }

    chart = new Chart<'line'>(canvasEl, {
      type: 'line',
      plugins: [crosshair],
      data: {
        labels,
        datasets: [
          {
            label: 'Nilai portofolio',
            data: balances,
            borderColor: '#2563eb',
            backgroundColor: '#2563eb14',
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointBackgroundColor: '#2563eb',
            fill: 'origin'
          },
          {
            label: 'Total setoran',
            data: contributions,
            borderColor: '#64748b',
            borderDash: [6, 5],
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointBackgroundColor: '#64748b',
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        // Grafik di-update tiap ketikan; animasi yang masih berjalan bisa menimpa posisi titik yang baru.
        animation: false,
        interaction: { mode: 'index', intersect: false },
        layout: { padding: { top: 8, right: 8 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltipStyle,
            callbacks: {
              title: (items) => {
                const month = Number(items[0]?.label) || 0;
                const years = Math.floor(month / 12);
                const rest = month % 12;
                if (!month) return 'Mulai';
                return [years ? `${years} tahun` : '', rest ? `${rest} bulan` : ''].filter(Boolean).join(' ');
              },
              label: (context) => `${context.dataset.label}: ${formatMoney(Number(context.parsed.y) || 0)}`
            }
          }
        },
        scales: {
          x: {
            border: { display: false },
            grid: { display: false },
            title: { display: true, text: 'Tahun ke-', color: CHART_INK, font: { family: CHART_FONT, size: 11 } },
            ticks: {
              autoSkip: false,
              maxRotation: 0,
              color: CHART_INK,
              font: { family: CHART_FONT, size: 11 },
              callback(_value, index, ticks) {
                const years = Math.floor((ticks.length - 1) / 12);
                const step = Math.max(1, Math.ceil(years / 6)) * 12;
                return index % step === 0 ? String(index / 12) : null;
              }
            }
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: CHART_GRID },
            ticks: {
              maxTicksLimit: 5,
              padding: 8,
              color: CHART_INK,
              font: { family: CHART_FONT, size: 11 },
              callback: (value) => formatCompact(Number(value))
            }
          }
        }
      }
    });
  }

  onMount(() => render(points));
  $: render(points);
  onDestroy(() => chart?.destroy());
</script>

<ul class="key">
  <li><span class="key__line"></span>Nilai portofolio</li>
  <li><span class="key__line key__line--dashed"></span>Total setoran</li>
</ul>
<div class="chart" role="img" aria-label="Grafik proyeksi nilai portofolio dibanding total setoran">
  <canvas bind:this={canvasEl}></canvas>
</div>

<style>
  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem 1rem;
    margin: 0 0 0.5rem;
    padding: 0;
    list-style: none;
    font-size: 0.8125rem;
    color: var(--ui-text-2);
  }

  .key li {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  .key__line {
    width: 1.125rem;
    border-top: 2px solid #2563eb;
  }

  .key__line--dashed {
    border-top: 2px dashed #64748b;
  }

  .chart {
    position: relative;
    width: 100%;
    height: 16rem;
  }

  @media (min-width: 720px) {
    .chart {
      height: 20rem;
    }
  }
</style>
