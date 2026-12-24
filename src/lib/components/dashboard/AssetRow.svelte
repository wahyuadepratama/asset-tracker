<script lang="ts">
  import Icon from '@iconify/svelte';
  import { formatMoney, formatNumber, formatPercent, formatPeriod } from '$lib/utils/format';

  export let asset: any;
  export let histories: any[] = [];
  /** Nilai setelah dikonversi; null jika asetnya rupiah atau kursnya belum diisi. */
  export let idrValue: number | null = null;
  export let expanded = false;
  export let deletingAssetId = '';
  export let deletingHistoryId = '';
  export let onToggle: () => void;
  export let onRecord: () => void;
  export let onDeleteAsset: () => void;
  export let onDeleteHistory: (history: any) => void;

  const HISTORY_LIMIT = 6;
  let showAll = false;

  $: panelId = `asset-history-${asset.id}`;
  $: shown = showAll ? histories : histories.slice(0, HISTORY_LIMIT);
  $: hasRecord = Boolean(asset.last_update_year && asset.last_update_month);
</script>

<li class="asset">
  <div class="asset__info">
    <h3 class="asset__name">{asset.name}</h3>
    {#if asset.description || asset.depreciation_rate}
      <p class="asset__desc">
        {[asset.description, asset.depreciation_rate ? `Depresiasi ${formatPercent(asset.depreciation_rate, 2)}/bulan` : '']
          .filter(Boolean)
          .join(' · ')}
      </p>
    {/if}
  </div>

  <p class="asset__value ui-num">
    {formatMoney(asset.total_value, asset.currency)}
    {#if idrValue !== null}<small>≈ {formatMoney(idrValue)}</small>{/if}
  </p>

  <p class="asset__status" class:asset__status--stale={asset.needs_update} class:asset__status--fresh={hasRecord && !asset.is_stale}>
    <Icon icon={asset.needs_update ? 'mdi:clock-alert-outline' : hasRecord ? 'mdi:check-circle-outline' : 'mdi:circle-outline'} width="15" height="15" />
    {#if !hasRecord}
      Belum ada nilai
    {:else if asset.is_stale}
      Terakhir {formatPeriod(asset.last_update_year, asset.last_update_month)}
    {:else}
      Update {formatPeriod(asset.last_update_year, asset.last_update_month)}
    {/if}
  </p>

  <div class="asset__actions">
    <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" aria-expanded={expanded} aria-controls={panelId} on:click={onToggle}>
      Riwayat
      <span class="asset__chevron" class:asset__chevron--open={expanded}>
        <Icon icon="mdi:chevron-down" width="18" height="18" />
      </span>
    </button>
    <button type="button" class="ui-btn ui-btn--soft ui-btn--sm" aria-label={`Catat nilai ${asset.name}`} on:click={onRecord}>
      Catat
    </button>
  </div>

  <div class="asset__history" id={panelId} hidden={!expanded}>
    {#if histories.length > 0}
      <ul class="history">
        {#each shown as history (history.id)}
          {@const deleting = deletingHistoryId === String(history.id)}
          <li class="history__row">
            <div class="history__text">
              <span class="history__date">{formatPeriod(history.year, history.month)}</span>
              <span class="history__meta">
                {formatNumber(history.value, 8)} unit{history.note ? ` · ${history.note}` : ''}
              </span>
            </div>
            <span class="history__amount ui-num">{formatMoney(history.value_in_currency, asset.currency)}</span>
            <button
              type="button"
              class="ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm history__delete"
              aria-label={`Hapus catatan ${formatPeriod(history.year, history.month)}`}
              disabled={!!deletingHistoryId}
              aria-busy={deleting}
              on:click={() => onDeleteHistory(history)}
            >
              {#if deleting}
                <span class="ui-spinner" aria-hidden="true"></span>
              {:else}
                <Icon icon="mdi:trash-can-outline" width="18" height="18" />
              {/if}
            </button>
          </li>
        {/each}
      </ul>
      {#if histories.length > HISTORY_LIMIT}
        <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm ui-btn--block" on:click={() => (showAll = !showAll)}>
          {showAll ? 'Ringkas' : `Tampilkan semua (${histories.length})`}
        </button>
      {/if}
    {:else}
      <div class="history__empty">
        <p>Belum ada riwayat untuk aset ini.</p>
        <button
          type="button"
          class="ui-btn ui-btn--danger-ghost ui-btn--sm"
          disabled={!!deletingAssetId}
          aria-busy={deletingAssetId === String(asset.id)}
          on:click={onDeleteAsset}
        >
          {#if deletingAssetId === String(asset.id)}
            <span class="ui-spinner" aria-hidden="true"></span>
          {:else}
            <Icon icon="mdi:trash-can-outline" width="18" height="18" />
          {/if}
          Hapus aset
        </button>
      </div>
    {/if}
  </div>
</li>

<style>
  .asset {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'info value'
      'status actions'
      'history history';
    align-items: center;
    column-gap: 0.75rem;
    row-gap: 0.375rem;
    padding: 0.875rem 1rem;
  }

  .asset p {
    margin: 0;
  }

  .asset__info {
    grid-area: info;
    align-self: start;
    min-width: 0;
  }

  .asset__name {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 600;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .asset__desc {
    font-size: 0.8125rem;
    line-height: 1.45;
    color: var(--ui-text-3);
    overflow-wrap: anywhere;
  }

  .asset__value {
    grid-area: value;
    align-self: start;
    font-size: 0.9375rem;
    font-weight: 650;
    line-height: 1.4;
    text-align: right;
    white-space: nowrap;
  }

  .asset__value small {
    display: block;
    font-size: 0.75rem;
    font-weight: 400;
    color: var(--ui-text-3);
  }

  .asset__status {
    grid-area: status;
    display: flex;
    align-items: center;
    gap: 0.3125rem;
    font-size: 0.75rem;
    color: var(--ui-text-3);
  }

  .asset__status :global(svg) {
    flex-shrink: 0;
  }

  .asset__status--stale {
    font-weight: 600;
    color: var(--ui-warning);
  }

  .asset__status--fresh {
    color: var(--ui-success);
  }

  .asset__actions {
    grid-area: actions;
    display: flex;
    gap: 0.25rem;
  }

  .asset__actions .ui-btn--ghost {
    gap: 0.125rem;
    padding: 0 0.5rem;
  }

  .asset__chevron {
    display: flex;
    transition: transform 0.18s;
  }

  .asset__chevron--open {
    transform: rotate(180deg);
  }

  .asset__history {
    grid-area: history;
    min-width: 0;
    margin-top: 0.25rem;
    padding: 0.25rem;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-surface-2);
  }

  .asset__history[hidden] {
    display: none;
  }

  .history {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .history__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.5rem;
    padding: 0.25rem 0 0.25rem 0.625rem;
  }

  .history__row + .history__row {
    border-top: 1px solid var(--ui-border);
  }

  .history__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .history__date {
    font-size: 0.8125rem;
    font-weight: 600;
  }

  .history__meta {
    font-size: 0.75rem;
    line-height: 1.45;
    color: var(--ui-text-3);
    overflow-wrap: anywhere;
  }

  .history__amount {
    font-size: 0.8125rem;
    font-weight: 600;
    text-align: right;
  }

  .history__delete {
    color: var(--ui-text-3);
  }

  .history__delete:hover {
    color: var(--ui-danger-ink);
  }

  .history__empty {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem 0.75rem;
    padding: 0.375rem 0.375rem 0.375rem 0.625rem;
    font-size: 0.8125rem;
    color: var(--ui-text-3);
  }

  /* Mengikuti lebar daftar, bukan layar: di desktop kecil daftar berbagi ruang dengan sidebar dan kategori. */
  @container (min-width: 36rem) {
    .asset {
      grid-template-columns: minmax(0, 1fr) auto 11.5rem;
      grid-template-areas:
        'info value actions'
        'status value actions'
        'history history history';
      column-gap: 1rem;
      row-gap: 0.1875rem;
      padding: 0.875rem 1.25rem;
    }

    .asset__value {
      align-self: center;
      font-size: 1rem;
    }

    .asset__actions {
      justify-content: flex-end;
    }

    .asset__history {
      margin-top: 0.625rem;
    }
  }
</style>
