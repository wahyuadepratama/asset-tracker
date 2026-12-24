<script lang="ts">
  import Icon from '@iconify/svelte';
  import AllocationDonut from '$lib/components/AllocationDonut.svelte';
  import MoneyInput from '$lib/components/ui/MoneyInput.svelte';
  import { formatMoney, formatPercent } from '$lib/utils/format';
  import {
    REBALANCING_PALETTE,
    categoryValueFromAssets,
    computeRebalancing,
    createRebalancingExtra,
    createRebalancingGroup,
    type RebalancingExtra,
    type RebalancingGroup
  } from '$lib/utils/rebalancing';

  export let categories: any[] = [];
  export let assets: any[] = [];
  export let groups: RebalancingGroup[] = [];
  export let confirmDelete: (title: string, message: string, confirmLabel: string) => Promise<boolean>;

  let colorPickerFor = '';

  $: result = computeRebalancing(groups, assets, categories);
  $: overlapNames = result.overlapCategoryIds
    .map((id) => categories.find((category) => String(category.id) === id)?.name || id)
    .filter(Boolean);

  function updateGroup(groupId: string, patch: (group: RebalancingGroup) => Partial<RebalancingGroup>) {
    groups = groups.map((group) => (group.id === groupId ? { ...group, ...patch(group) } : group));
  }

  function addGroup() {
    groups = [...groups, createRebalancingGroup(groups.length)];
  }

  async function removeGroup(group: RebalancingGroup) {
    const hasContent = group.categoryIds.length > 0 || group.extras.length > 0;
    if (
      hasContent &&
      !(await confirmDelete(
        `Hapus label "${group.label.trim() || 'Tanpa label'}"?`,
        'Pilihan kategori dan data manual di label ini ikut terhapus. Data aset Anda tidak berubah.',
        'Hapus label'
      ))
    )
      return;
    groups = groups.filter((item) => item.id !== group.id);
  }

  function toggleCategory(groupId: string, categoryId: string) {
    updateGroup(groupId, (group) => ({
      categoryIds: group.categoryIds.includes(categoryId)
        ? group.categoryIds.filter((item) => item !== categoryId)
        : [...group.categoryIds, categoryId]
    }));
  }

  function updateExtra(groupId: string, extraId: string, patch: Partial<RebalancingExtra>) {
    updateGroup(groupId, (group) => ({
      extras: group.extras.map((extra) => (extra.id === extraId ? { ...extra, ...patch } : extra))
    }));
  }
</script>

{#if groups.length === 0}
  <section class="ui-card ui-empty">
    <Icon icon="mdi:chart-donut" width="36" height="36" />
    <h2 class="ui-empty__title">Kelompokkan aset dengan label Anda sendiri</h2>
    <p class="ui-empty__text">
      Gabungkan beberapa kategori jadi satu label, lalu lihat porsinya. Misalnya "Agresif" berisi Crypto dan Saham,
      "Aman" berisi Emas dan Tabungan.
    </p>
    <button type="button" class="ui-btn ui-btn--primary" on:click={addGroup}>Buat label pertama</button>
  </section>
{:else}
  <div class="layout">
    <section class="ui-card chart">
      <div class="ui-card__head">
        <div>
          <h2 class="ui-card__title">Alokasi saat ini</h2>
          <p class="ui-card__hint ui-num">Total {formatMoney(result.total)}</p>
        </div>
      </div>
      <AllocationDonut slices={result.slices} emptyText="Pilih kategori atau isi data manual untuk melihat porsinya." />
    </section>

    <div class="groups">
      {#if overlapNames.length > 0}
        <p class="ui-notice ui-notice--warn" role="status">
          {overlapNames.join(', ')} dipakai di lebih dari satu label, jadi nilainya terhitung dobel.
        </p>
      {/if}

      {#each result.computed as group, index (group.id)}
        <section class="ui-card group" aria-label={group.label.trim() || 'Tanpa label'}>
          <header class="group__head">
            <button
              type="button"
              class="group__color"
              aria-label="Ubah warna label"
              aria-expanded={colorPickerFor === group.id}
              on:click={() => (colorPickerFor = colorPickerFor === group.id ? '' : group.id)}
            >
              <span style={`background: ${group.color}`}></span>
            </button>
            <input
              class="ui-input group__label"
              type="text"
              value={group.label}
              placeholder={`Aset ${String.fromCharCode(65 + (index % 26))}`}
              aria-label="Nama label"
              on:input={(event) => {
                const label = event.currentTarget.value;
                updateGroup(group.id, () => ({ label }));
              }}
            />
            <button
              type="button"
              class="ui-btn ui-btn--ghost ui-btn--icon"
              aria-label={`Hapus label ${group.label}`}
              on:click={() => removeGroup(group)}
            >
              <Icon icon="mdi:trash-can-outline" width="20" height="20" />
            </button>
          </header>

          {#if colorPickerFor === group.id}
            <div class="palette" role="group" aria-label="Warna label">
              {#each REBALANCING_PALETTE as color, colorIndex}
                <button
                  type="button"
                  class="palette__color"
                  aria-label={`Warna ${colorIndex + 1}`}
                  aria-pressed={group.color === color}
                  on:click={() => {
                    updateGroup(group.id, () => ({ color }));
                    colorPickerFor = '';
                  }}
                >
                  <span style={`background: ${color}`}></span>
                </button>
              {/each}
            </div>
          {/if}

          <p class="group__total">
            <strong class="ui-num">{formatPercent(group.percent, 2)}</strong>
            <span class="ui-num">{formatMoney(group.value)}</span>
          </p>

          <div class="ui-field">
            <p class="ui-label">Kategori</p>
            {#if categories.length === 0}
              <p class="ui-help">Belum ada kategori. Tambahkan dulu di halaman Aset.</p>
            {:else}
              <div class="group__chips">
                {#each categories as category (category.id)}
                  {@const categoryId = String(category.id)}
                  {@const selected = group.categoryIds.includes(categoryId)}
                  <button
                    type="button"
                    class="ui-chip"
                    class:chip--overlap={selected && result.overlapCategoryIds.includes(categoryId)}
                    aria-pressed={selected}
                    on:click={() => toggleCategory(group.id, categoryId)}
                  >
                    {#if selected}<Icon icon="mdi:check" width="16" height="16" />{/if}
                    {category.name}
                    <span class="group__chip-value ui-num">{formatMoney(categoryValueFromAssets(assets, categoryId))}</span>
                  </button>
                {/each}
              </div>
            {/if}
          </div>

          <div class="ui-field">
            <p class="ui-label">Data manual <span class="ui-label__optional">(di luar data aset)</span></p>
            {#each group.extras as extra (extra.id)}
              <div class="extra">
                <input
                  class="ui-input"
                  type="text"
                  value={extra.name}
                  placeholder="Nama"
                  aria-label="Nama data manual"
                  on:input={(event) => updateExtra(group.id, extra.id, { name: event.currentTarget.value })}
                />
                <span class="ui-affix ui-affix--pre">
                  <span class="ui-affix__pre" aria-hidden="true">Rp</span>
                  <MoneyInput
                    value={extra.value || null}
                    ariaLabel="Nilai data manual"
                    onInput={(value) => updateExtra(group.id, extra.id, { value: value ?? 0 })}
                  />
                </span>
                <button
                  type="button"
                  class="ui-btn ui-btn--ghost ui-btn--icon"
                  aria-label={`Hapus data manual ${extra.name}`}
                  on:click={() =>
                    updateGroup(group.id, (item) => ({ extras: item.extras.filter((row) => row.id !== extra.id) }))}
                >
                  <Icon icon="mdi:close" width="20" height="20" />
                </button>
              </div>
            {/each}
            <button
              type="button"
              class="ui-btn ui-btn--ghost ui-btn--sm group__add"
              on:click={() => updateGroup(group.id, (item) => ({ extras: [...item.extras, createRebalancingExtra()] }))}
            >
              <Icon icon="mdi:plus" width="18" height="18" />
              Tambah data manual
            </button>
          </div>
        </section>
      {/each}

      <button type="button" class="ui-btn ui-btn--block" on:click={addGroup}>
        <Icon icon="mdi:plus" width="18" height="18" />
        Tambah label
      </button>
    </div>
  </div>
{/if}

<style>
  .layout,
  .groups {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
  }

  .group {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .group p {
    margin: 0;
  }

  .group__head {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.25rem;
    margin: -0.25rem -0.5rem 0 -0.6875rem;
  }

  .group__color,
  .palette__color {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 2px solid transparent;
    border-radius: 0.75rem;
    background: transparent;
    cursor: pointer;
  }

  .group__color span,
  .palette__color span {
    width: 1.375rem;
    height: 1.375rem;
    border-radius: 0.4375rem;
  }

  .group__color:hover,
  .palette__color:hover {
    background: #eef1f5;
  }

  .group__color:focus-visible,
  .palette__color:focus-visible {
    outline: 2px solid var(--ui-primary);
  }

  .palette {
    display: grid;
    grid-template-columns: repeat(auto-fill, 2.75rem);
    gap: 0.125rem;
    padding: 0.25rem;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-surface-2);
  }

  .palette__color[aria-pressed='true'] {
    border-color: var(--ui-text);
  }

  .group__label {
    padding-left: 0.375rem;
    border-color: transparent;
    font-weight: 650;
  }

  .group__label:hover:not(:focus) {
    border-color: var(--ui-border-strong);
  }

  .group .group__total {
    display: flex;
    align-items: baseline;
    gap: 0.625rem;
    margin-top: -0.5rem;
    font-size: 0.875rem;
    color: var(--ui-text-3);
  }

  .group__total strong {
    font-size: 1.375rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--ui-text);
  }

  .group__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }

  .group__chips .ui-chip {
    max-width: 100%;
  }

  .group__chip-value {
    font-weight: 400;
    color: var(--ui-text-3);
  }

  .ui-chip[aria-pressed='true'] .group__chip-value {
    color: inherit;
  }

  .group__chips .chip--overlap[aria-pressed='true'] {
    border-color: var(--ui-warning-border);
    background: var(--ui-warning-soft);
    color: var(--ui-warning);
  }

  .extra {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) auto;
    align-items: center;
    gap: 0.375rem;
  }

  .group__add {
    align-self: flex-start;
    margin-left: -0.5rem;
    color: var(--ui-primary-ink);
  }

  @media (min-width: 1024px) {
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(20rem, 25rem);
      align-items: start;
      gap: 1.25rem;
    }

    .chart {
      position: sticky;
      top: calc(var(--topbar-height, 4.5rem) + 0.5rem);
      order: 2;
    }
  }
</style>
