<script context="module" lang="ts">
  export type DonutSlice = { id: string; label: string; color: string; value: number };
</script>

<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Chart from 'chart.js/auto';
  import { prefersReducedMotion } from '$lib/chart/theme';
  import { formatCompact, formatMoney, formatPercent } from '$lib/utils/format';

  export let slices: DonutSlice[] = [];
  export let emptyText = 'Belum ada data alokasi.';

  const LEGEND_LIMIT = 6;

  let canvasEl: HTMLCanvasElement;
  let chart: Chart<'doughnut'> | undefined;
  let activeId: string | null = null;
  let showAll = false;

  $: visible = slices.filter((slice) => slice.value > 0);
  $: total = visible.reduce((sum, slice) => sum + slice.value, 0);
  $: active = visible.find((slice) => slice.id === activeId) ?? null;
  $: legend = showAll || visible.length <= LEGEND_LIMIT + 1 ? visible : visible.slice(0, LEGEND_LIMIT);

  function render(data: DonutSlice[]) {
    if (!canvasEl) return;
    const values = data.map((slice) => slice.value);
    const colors = data.map((slice) => slice.color);
    if (chart) {
      chart.data.labels = data.map((slice) => slice.label);
      chart.data.datasets[0].data = values;
      chart.data.datasets[0].backgroundColor = colors;
      chart.data.datasets[0].hoverBackgroundColor = colors;
      chart.update();
      return;
    }
    chart = new Chart<'doughnut'>(canvasEl, {
      type: 'doughnut',
      data: {
        labels: data.map((slice) => slice.label),
        datasets: [
          {
            data: values,
            backgroundColor: colors,
            hoverBackgroundColor: colors,
            borderColor: '#fff',
            hoverBorderColor: '#fff',
            borderWidth: 2,
            hoverOffset: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        layout: { padding: 4 },
        animation: prefersReducedMotion() ? false : { duration: 350 },
        // Detail irisan tampil di tengah donut, jadi tooltip tidak diperlukan.
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        onHover: (_event, elements) => {
          activeId = elements.length ? (visible[elements[0].index]?.id ?? null) : null;
        }
      }
    });
  }

  function highlight(id: string | null) {
    activeId = id;
    const index = visible.findIndex((slice) => slice.id === id);
    chart?.setActiveElements(index >= 0 ? [{ datasetIndex: 0, index }] : []);
    chart?.update();
  }

  onMount(() => render(visible));
  $: render(visible);
  onDestroy(() => chart?.destroy());
</script>

<div class="alloc">
  {#if visible.length === 0}
    <p class="alloc__empty">{emptyText}</p>
  {/if}
  <div class="alloc__grid" hidden={visible.length === 0}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="alloc__donut" on:mouseleave={() => highlight(null)}>
      <canvas bind:this={canvasEl} aria-hidden="true"></canvas>
      <div class="alloc__center">
        <span class="alloc__center-label">{active ? active.label : 'Total'}</span>
        <strong class="alloc__center-value ui-num">{formatCompact(active ? active.value : total)}</strong>
        {#if active}
          <span class="alloc__center-pct ui-num">{formatPercent((active.value / total) * 100)}</span>
        {/if}
      </div>
    </div>

    <div class="alloc__side">
      <ul class="legend">
        {#each legend as slice (slice.id)}
          <li>
            <button
              type="button"
              class="legend__row"
              class:legend__row--active={activeId === slice.id}
              on:mouseenter={() => highlight(slice.id)}
              on:mouseleave={() => highlight(null)}
              on:focus={() => highlight(slice.id)}
              on:blur={() => highlight(null)}
              on:click={() => highlight(slice.id)}
            >
              <span class="legend__dot" style={`background: ${slice.color}`}></span>
              <span class="legend__name">{slice.label}</span>
              <span class="legend__value ui-num">{formatMoney(slice.value)}</span>
              <span class="legend__pct ui-num">{formatPercent((slice.value / total) * 100)}</span>
            </button>
          </li>
        {/each}
      </ul>
      {#if visible.length > LEGEND_LIMIT + 1}
        <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" on:click={() => (showAll = !showAll)}>
          {showAll ? 'Ringkas' : `Tampilkan semua (${visible.length})`}
        </button>
      {/if}
    </div>
  </div>
</div>

<style>
  .alloc {
    container-type: inline-size;
  }

  .alloc__grid {
    display: grid;
    gap: 1rem;
    align-items: center;
  }

  .alloc__grid[hidden] {
    display: none;
  }

  .alloc__donut {
    position: relative;
    width: 13rem;
    height: 13rem;
    margin: 0 auto;
  }

  .alloc__center {
    position: absolute;
    inset: 22%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    pointer-events: none;
  }

  .alloc__center-label {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.75rem;
    color: var(--ui-text-3);
  }

  .alloc__center-value {
    font-size: 1.125rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--ui-text);
  }

  .alloc__center-pct {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--ui-text-2);
  }

  .alloc__side {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    min-width: 0;
  }

  .legend {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .legend__row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto 3.25rem;
    align-items: center;
    gap: 0.625rem;
    width: 100%;
    min-height: 2.5rem;
    padding: 0.25rem 0.5rem;
    border: none;
    border-radius: 0.5rem;
    background: transparent;
    color: var(--ui-text);
    font: inherit;
    font-size: 0.8125rem;
    text-align: left;
    cursor: default;
    -webkit-tap-highlight-color: transparent;
  }

  .legend__row--active {
    background: #f1f4f8;
  }

  .legend__row:focus-visible {
    outline: 2px solid var(--ui-primary);
    outline-offset: -2px;
  }

  .legend__dot {
    width: 0.625rem;
    height: 0.625rem;
    border-radius: 0.1875rem;
  }

  .legend__name {
    line-height: 1.35;
    overflow-wrap: anywhere;
    font-weight: 500;
  }

  .legend__value {
    color: var(--ui-text-3);
  }

  .legend__pct {
    font-weight: 650;
    text-align: right;
  }

  .alloc__empty {
    margin: 0;
    padding: 2rem 1rem;
    text-align: center;
    font-size: 0.875rem;
    line-height: 1.55;
    color: var(--ui-text-3);
  }

  /* Kartu sangat sempit: nilai turun ke bawah nama supaya nama tidak patah di tengah kata. */
  @container (max-width: 18rem) {
    .legend__row {
      grid-template-columns: auto minmax(0, 1fr) 3.25rem;
      row-gap: 0;
    }

    .legend__value {
      grid-area: 2 / 2;
    }

    .legend__pct {
      grid-area: 1 / 3 / span 2;
    }
  }

  @container (min-width: 32rem) {
    .alloc__grid {
      grid-template-columns: 13rem minmax(0, 1fr);
      gap: 1.5rem;
    }
  }
</style>
