<script lang="ts">
  import Icon from '@iconify/svelte';
  import { formatMoney, formatPercent } from '$lib/utils/format';

  export let netWorth = 0;
  export let totalAssets = 0;
  export let totalLiabilities = 0;
  /** Net worth bulan lalu; null jika belum ada catatan sebelum bulan ini. */
  export let previousNetWorth: number | null = null;

  $: change = previousNetWorth === null ? null : netWorth - previousNetWorth;
  $: changePct = change !== null && previousNetWorth ? (change / Math.abs(previousNetWorth)) * 100 : null;
</script>

<section class="ui-card" aria-label="Ringkasan keuangan">
  <div class="ui-fit">
    <div class="worth">
      <div class="worth__main">
        <p class="worth__label">Net worth</p>
        <p class="ui-fit__lg ui-num" style={`--chars: ${formatMoney(netWorth).length}`}>{formatMoney(netWorth)}</p>
        {#if change !== null}
          <p class="worth__change" class:worth__change--up={change > 0} class:worth__change--down={change < 0}>
            {#if change !== 0}
              <Icon icon={change > 0 ? 'mdi:arrow-up' : 'mdi:arrow-down'} width="16" height="16" />
            {/if}
            <span class="ui-num">
              {change === 0 ? 'Tidak berubah' : formatMoney(Math.abs(change))}{changePct ? ` (${formatPercent(Math.abs(changePct))})` : ''}
            </span>
            <span class="worth__since">dari bulan lalu</span>
          </p>
        {/if}
      </div>
      <dl class="worth__split">
        <div>
          <dt>Total aset</dt>
          <dd class="ui-fit__sm ui-num" style={`--chars: ${formatMoney(totalAssets).length}`}>{formatMoney(totalAssets)}</dd>
        </div>
        <div>
          <dt>Total hutang</dt>
          <dd
            class="ui-fit__sm ui-num"
            class:worth__debt={totalLiabilities > 0}
            style={`--chars: ${formatMoney(totalLiabilities).length}`}
          >
            {formatMoney(totalLiabilities)}
          </dd>
        </div>
      </dl>
    </div>
  </div>
</section>

<style>
  .worth {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .worth p {
    margin: 0;
  }

  .worth__label,
  .worth dt {
    font-size: 0.8125rem;
    color: var(--ui-text-3);
  }

  .worth__change {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--ui-text-2);
  }

  .worth__change--up {
    color: var(--ui-success);
  }

  .worth__change--down {
    color: var(--ui-danger-ink);
  }

  .worth__since {
    font-weight: 400;
    color: var(--ui-text-3);
  }

  .worth__split {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    margin: 0;
    padding-top: 1rem;
    border-top: 1px solid var(--ui-border);
  }

  .worth dd {
    margin: 0.125rem 0 0;
  }

  .worth .worth__debt {
    color: var(--ui-danger-ink);
  }

  @container (min-width: 48rem) {
    .worth {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 2rem;
    }

    .worth__split {
      display: flex;
      gap: 2.5rem;
      padding: 0.25rem 0 0.25rem 2.5rem;
      border-top: none;
      border-left: 1px solid var(--ui-border);
    }
  }
</style>
