<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';

  type CompoundingPoint = {
    month: number;
    balance: number;
    contribution: number;
    interest: number;
  };

  export let points: CompoundingPoint[] = [];

  let canvasEl: HTMLCanvasElement | null = null;
  let chartInstance: Chart<'line'> | undefined;

  function formatIdr(value: number): string {
    return `IDR ${Math.round(value).toLocaleString('id-ID')}`;
  }

  function buildChart() {
    if (!canvasEl) return;
    chartInstance?.destroy();

    if (!points.length) return;

    chartInstance = new Chart<'line'>(canvasEl, {
      type: 'line',
      data: {
        labels: points.map((item) => `Bln ${item.month}`),
        datasets: [
          {
            label: 'Nilai Portofolio',
            data: points.map((item) => item.balance),
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.14)',
            borderWidth: 2.5,
            pointRadius: 0,
            fill: true,
            tension: 0.28
          },
          {
            label: 'Total Setoran',
            data: points.map((item) => item.contribution),
            borderColor: '#64748b',
            borderDash: [6, 5],
            borderWidth: 2,
            pointRadius: 0,
            fill: false,
            tension: 0.2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'bottom'
          },
          tooltip: {
            callbacks: {
              label(context) {
                return `${context.dataset.label}: ${formatIdr(Number(context.parsed.y) || 0)}`;
              }
            }
          }
        },
        scales: {
          x: {
            ticks: {
              maxTicksLimit: 8,
              callback(value) {
                const label = this.getLabelForValue(Number(value));
                return label.replace('Bln ', 'B');
              }
            }
          },
          y: {
            beginAtZero: true,
            ticks: {
              callback(value) {
                return formatIdr(Number(value) || 0);
              }
            }
          }
        }
      }
    });
  }

  onMount(() => {
    buildChart();
  });

  $: points, buildChart();

  onDestroy(() => {
    chartInstance?.destroy();
  });
</script>

<div class="compounding-chart-wrap">
  <canvas bind:this={canvasEl}></canvas>
</div>

<style>
  .compounding-chart-wrap {
    width: 100%;
    height: 320px;
  }
</style>
