<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';

  // assetHistory bisa berisi total_unit_assets dalam bentuk string (misal: "2.5M", "1.2K") atau number
  export let assetHistory: { date: string; total_unit_assets: number }[] = [];
  /** mom = monthly points, yoy = year-end snapshot per year */
  export let groupBy: 'mom' | 'yoy' = 'mom';

  let canvasElValue: HTMLCanvasElement | null = null;
  let chartAssetValue: Chart | undefined;

  // Format data bulanan dan cari min/max untuk sumbu Y
  function formatChartData() {
    const monthlyData: { [month: string]: number } = {};

    assetHistory.forEach(item => {
      const month = String(item.date).slice(0, 7); // format: YYYY-MM
      if (!monthlyData[month]) monthlyData[month] = 0;
      monthlyData[month] += item.total_unit_assets;
      if (monthlyData[month] < 0) monthlyData[month] = monthlyData[month] * -1;
    });

    const months = Object.keys(monthlyData).sort();

    if (groupBy === 'yoy') {
      const yearly: { [year: string]: { month: string; value: number } } = {};
      for (const month of months) {
        const year = month.slice(0, 4);
        if (!yearly[year] || month > yearly[year].month) {
          yearly[year] = { month, value: monthlyData[month] };
        }
      }
      const labels = Object.keys(yearly).sort();
      const data = labels.map((year) => yearly[year].value);
      let min = data.length > 0 ? Math.min(...data) : 0;
      let max = data.length > 0 ? Math.max(...data) : 0;
      if (min === max) {
        min = min * 0.95;
        max = max * 1.05;
      }
      return { labels, data, minY: min, maxY: max, mode: 'yoy' as const };
    }

    const labels = months;
    const data = labels.map(month => monthlyData[month]);

    let min = data.length > 0 ? Math.min(...data) : 0;
    let max = data.length > 0 ? Math.max(...data) : 0;

    if (min === max) {
      min = min * 0.95;
      max = max * 1.05;
    }

    return { labels, data, minY: min, maxY: max, mode: 'mom' as const };
  }

  function formatMonthLabel(label: string): string {
    const [year, month] = label.split('-');
    const bulan = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];
    return `${bulan[parseInt(month, 10) - 1]} ${year}`;
  }

  function formatAxisLabel(label: string, mode: 'mom' | 'yoy'): string {
    if (mode === 'yoy') return label;
    return formatMonthLabel(label);
  }

  function renderChartValue() {
    if (!canvasElValue) return;

    const { labels, data, maxY, mode } = formatChartData();

    if (labels.length === 0 || data.length === 0) {
      if (chartAssetValue) {
        chartAssetValue.destroy();
        chartAssetValue = undefined;
      }
      return;
    }

    if (chartAssetValue) {
      chartAssetValue.destroy();
    }

    function formatMax4Digit(num: number | string): string {
      let n: number;
      if (typeof num === 'string') {
        n = parseFloat(num.replace(',', '.'));
      } else {
        n = num;
      }
      return n.toLocaleString('id-ID', { maximumFractionDigits: 4 });
    }

    chartAssetValue = new Chart(canvasElValue, {
      type: 'line',
      data: {
        labels: labels.map((label) => formatAxisLabel(label, mode)),
        datasets: [{
          label: 'Total Items',
          data,
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.15)',
          fill: true,
          tension: 0.35,
          pointRadius: 4,
          pointBackgroundColor: '#ef4444',
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text: mode === 'yoy' ? 'Snapshot akhir tahun' : 'Total in Value or Items',
            font: { size: 18 }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                return formatMax4Digit(context.parsed.y);
              }
            }
          }
        },
        scales: {
          y: {
            min: 0,
            max: maxY * 1.1,
            beginAtZero: true,
            grace: '2%',
            ticks: {
              callback: function(val: any) {
                return formatMax4Digit(val);
              },
              padding: 8
            }
          },
          x: {
            ticks: {
              padding: 8
            }
          }
        }
      }
    });
  }

  onMount(() => {
    renderChartValue();
  });

  $: assetHistory, groupBy, renderChartValue();

  onDestroy(() => {
    chartAssetValue?.destroy();
  });
</script>

<div style="width: 100%; height: 320px;">
  <canvas bind:this={canvasElValue} style="max-width: 100%; height: 100%;"></canvas>
</div>
