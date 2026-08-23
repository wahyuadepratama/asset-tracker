<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';
  import { donutInsideLabels } from '$lib/chart/donutInsideLabels';

  // assets: array of { id, name, category_id, value, ... }
  export let assets: any[] = [];
  // assetCategories: array of { id, name, color?, is_liability? }
  export let assetCategories: any[] = [];

  let pieCanvas: HTMLCanvasElement | null = null;
  let allocationChart: Chart<'doughnut'> | undefined;

  // Defensive: Only build map if array is valid
  $: categoryMap = Array.isArray(assetCategories)
    ? Object.fromEntries(
        assetCategories
          .filter(c => c && typeof c.id !== "undefined")
          .map(category => [category.id, category])
      )
    : {};

  // Prepare doughnut: one slice per non-liability category
  function getPieData() {
    const labels: string[] = [];
    const data: number[] = [];
    const backgroundColor: string[] = [];

    if (!Array.isArray(assetCategories)) return { labels, data, backgroundColor };

    const filteredCategories = assetCategories.filter(
      category =>
        category &&
        typeof category.id !== "undefined" &&
        typeof category.name !== "undefined" &&
        category.is_liability !== true
    );

    filteredCategories.forEach((category, idx) => {
      const assetsInCategory = Array.isArray(assets)
        ? assets.filter(
            asset =>
              asset &&
              typeof asset.category_id !== "undefined" &&
              asset.category_id === category.id
          )
        : [];

      let total = 0;
      assetsInCategory.forEach((asset) => {
        if (!asset) return;
        let val = 0;
        if (typeof asset.total_value === 'string') {
          val = parseFloat(asset.total_value.replace(/,/g, '')) || 0;
        } else if (typeof asset.total_value === 'number') {
          val = asset.total_value || 0;
        } else if (asset.value !== undefined) {
          if (typeof asset.value === 'string') {
            val = parseFloat(asset.value.replace(/,/g, '')) || 0;
          } else if (typeof asset.value === 'number') {
            val = asset.value || 0;
          }
        }
        total += Math.abs(val);
      });

      if (total > 0) {
        labels.push(category.name);
        backgroundColor.push(category.color || palette[idx % palette.length]);
        data.push(total);
      }
    });

    return { labels, data, backgroundColor };
  }

  // Simple color palette if category color missing
  const palette = [
    '#2563eb', '#f59e42', '#e5322d', '#48b774', '#8b5cf6', '#eab308', '#ef4444', '#06b6d4',
    '#7c3aed', '#fde047', '#f472b6', '#10b981', '#57534e'
  ];

  function renderPie() {
    // Avoid chart rendering if we don't have canvas or categories
    if (!pieCanvas || !Array.isArray(assetCategories) || assetCategories.length === 0) {
      allocationChart?.destroy();
      return;
    }

    const { labels, data, backgroundColor } = getPieData();

    if (!labels.length || !data.length) {
      allocationChart?.destroy();
      return;
    }

    if (allocationChart) {
      allocationChart.destroy();
    }
    allocationChart = new Chart<'doughnut'>(pieCanvas, {
      type: 'doughnut',
      plugins: [donutInsideLabels],
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor,
            borderWidth: 2,
            borderColor: "#fff",
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        cutout: '54%',
        plugins: {
          legend: { display: false },
          title: { display: false },
          tooltip: {
            callbacks: {
              label: function(context) {
                const name = context.label || '';
                const value = context.parsed || 0;
                const datasetData = Array.isArray(context.dataset.data)
                  ? context.dataset.data
                  : [];
                const total = (datasetData as number[]).reduce((a, b) => a + Number(b || 0), 0);
                const percent = total > 0 ? (value / total * 100).toFixed(2) : "0.00";
                return `${name}: ${value.toLocaleString('id-ID')} (${percent}%)`;
              }
            }
          }
        }
      }
    });
  }

  onMount(() => {
    renderPie();
  });

  $: {
    renderPie();
  }

  onDestroy(() => {
    allocationChart?.destroy();
  });
</script>

{#if Array.isArray(assets) && assets.length > 0 && Array.isArray(assetCategories) && assetCategories.length > 0}
  <div style="width: 100%; max-width: 280px; margin: 0 auto; padding: 0.35rem 0;">
    <canvas bind:this={pieCanvas} style="width:100%;"></canvas>
  </div>
{:else}
  <div style="text-align:center; padding: 1.25rem;">
    <p>Belum ada data alokasi.</p>
  </div>
{/if}
