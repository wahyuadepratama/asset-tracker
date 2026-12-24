<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Chart from 'chart.js/auto';
  import { CHART_FONT, CHART_GRID, CHART_INK, crosshair, prefersReducedMotion, tooltipStyle } from '$lib/chart/theme';

  export let points: { label: string; value: number }[] = [];
  export let name = '';
  export let color = '#2563eb';
  export let formatAxis: (value: number) => string = String;
  export let formatValue: (value: number) => string = String;

  let canvasEl: HTMLCanvasElement;
  let chart: Chart<'line'> | undefined;

  function render(data: typeof points, stroke: string) {
    if (!canvasEl) return;
    if (chart) {
      chart.data.labels = data.map((point) => point.label);
      chart.data.datasets[0].data = data.map((point) => point.value);
      chart.data.datasets[0].borderColor = stroke;
      chart.update();
      return;
    }

    chart = new Chart<'line'>(canvasEl, {
      type: 'line',
      plugins: [crosshair],
      data: {
        labels: data.map((point) => point.label),
        datasets: [
          {
            label: name,
            data: data.map((point) => point.value),
            borderColor: stroke,
            backgroundColor: `${stroke}14`,
            borderWidth: 2,
            fill: 'origin',
            tension: 0.25,
            // Hanya titik terakhir (nilai terkini) yang ditandai.
            pointRadius: (context) => (context.dataIndex === context.dataset.data.length - 1 ? 4 : 0),
            pointHoverRadius: 5,
            pointBackgroundColor: stroke,
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            pointHoverBorderColor: '#fff',
            pointHoverBorderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: prefersReducedMotion() ? false : { duration: 350 },
        interaction: { mode: 'index', intersect: false },
        layout: { padding: { top: 8, right: 8 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltipStyle,
            displayColors: false,
            callbacks: { label: (context) => formatValue(Number(context.parsed.y) || 0) }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: CHART_GRID },
            ticks: {
              maxTicksLimit: 5,
              padding: 8,
              color: CHART_INK,
              font: { family: CHART_FONT, size: 11 },
              callback: (value) => formatAxis(Number(value))
            }
          },
          x: {
            border: { display: false },
            grid: { display: false },
            ticks: {
              maxRotation: 0,
              autoSkipPadding: 16,
              color: CHART_INK,
              font: { family: CHART_FONT, size: 11 }
            }
          }
        }
      }
    });
  }

  onMount(() => render(points, color));
  $: render(points, color);
  onDestroy(() => chart?.destroy());
</script>

<div class="trend" role="img" aria-label={`Grafik garis ${name}`}>
  <canvas bind:this={canvasEl}></canvas>
</div>

<style>
  .trend {
    position: relative;
    width: 100%;
    height: 15rem;
  }

  @media (min-width: 720px) {
    .trend {
      height: 19rem;
    }
  }
</style>
