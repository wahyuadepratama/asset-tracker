<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';

  export let assetHistory: { date: string; total_assets?: number | string }[] = [];
  export let allowNegative = false;
  /** mom = monthly points, yoy = year-end snapshot per year */
  export let groupBy: 'mom' | 'yoy' = 'mom';

  let canvasEl: HTMLCanvasElement | null = null;
  let chartAssetGrowth: Chart | undefined;

  function parseAssetValue(val: string | number): number {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      if (val.endsWith('M')) return parseFloat(val) * 1_000_000;
      if (val.endsWith('K')) return parseFloat(val) * 1_000;
      return parseFloat(val);
    }
    return 0;
  }

  function monthKey(dateStr: string): string {
    return String(dateStr).slice(0, 7);
  }

  function formatChartData() {
    const monthlyData: { [month: string]: number } = {};

    assetHistory.forEach((item) => {
      const month = monthKey(item.date);
      if (!monthlyData[month]) monthlyData[month] = 0;
      let value = parseAssetValue((item as any).total_assets ?? 0);
      if (!allowNegative && value < 0) value *= -1;
      monthlyData[month] += value;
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
      let min = data.length ? Math.min(...data) : 0;
      let max = data.length ? Math.max(...data) : 0;
      if (min === max) {
        min = min * 0.95;
        max = max * 1.05;
      }
      return { labels, data, minY: min, maxY: max, mode: 'yoy' as const };
    }

    const labels = months;
    const data = labels.map((month) => monthlyData[month]);
    let min = data.length ? Math.min(...data) : 0;
    let max = data.length ? Math.max(...data) : 0;
    if (min === max) {
      min = min * 0.95;
      max = max * 1.05;
    }

    return { labels, data, minY: min, maxY: max, mode: 'mom' as const };
  }

  function formatValue(num: number | string): string {
    let n: number;
    if (typeof num === 'string') {
      const match = num.match(/^([\d.,]+)\s*([KMB])?$/i);
      if (match) {
        let value = parseFloat(match[1].replace(',', '.'));
        const suffix = match[2]?.toUpperCase();
        if (suffix === 'B') value *= 1_000_000_000;
        else if (suffix === 'M') value *= 1_000_000;
        else if (suffix === 'K') value *= 1_000;
        n = value;
      } else {
        n = parseFloat(num.replace(',', '.'));
      }
    } else {
      n = num;
    }

    if (n >= 1_000_000_000) {
      return (n / 1_000_000_000).toFixed(n % 1_000_000_000 === 0 ? 0 : 2).replace(/\.00$/, '') + 'B';
    }
    if (n >= 1_000_000) {
      return (n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 2).replace(/\.00$/, '') + 'M';
    }
    if (n >= 1_000) {
      return (n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 2).replace(/\.00$/, '') + 'K';
    }
    return n.toLocaleString('id-ID');
  }

  function formatMonthLabel(label: string): string {
    const [year, month] = label.split('-');
    const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${bulan[parseInt(month, 10) - 1]} ${year}`;
  }

  function formatAxisLabel(label: string, mode: 'mom' | 'yoy'): string {
    if (mode === 'yoy') return label;
    return formatMonthLabel(label);
  }

  function renderChart() {
    if (!canvasEl) return;
    const { labels, data, minY, maxY, mode } = formatChartData();

    if (chartAssetGrowth) {
      chartAssetGrowth.destroy();
    }
    if (!labels.length) return;

    chartAssetGrowth = new Chart(canvasEl, {
      type: 'line',
      data: {
        labels: labels.map((label) => formatAxisLabel(label, mode)),
        datasets: [{
          label: 'Total Aset',
          data,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.12)',
          fill: true,
          tension: 0.35,
          pointRadius: 4,
          pointBackgroundColor: '#2563eb',
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text: mode === 'yoy' ? 'Snapshot akhir tahun' : 'Nilai dalam mata uang',
            font: { size: 14 }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                return formatValue(context.parsed.y);
              }
            }
          }
        },
        scales: {
          y: {
            min: allowNegative ? Math.min(0, minY) : 0,
            max: maxY * 1.1,
            beginAtZero: !allowNegative,
            ticks: {
              callback: function(val: any) {
                return formatValue(val);
              },
              padding: 8
            }
          },
          x: {
            ticks: { padding: 8 }
          }
        }
      }
    });
  }

  onMount(() => {
    renderChart();
  });

  $: assetHistory, groupBy, renderChart();

  onDestroy(() => {
    chartAssetGrowth?.destroy();
  });
</script>

<div style="width: 100%; height: 320px;">
  <canvas bind:this={canvasEl} style="max-width: 100%; height: 100%;"></canvas>
</div>
