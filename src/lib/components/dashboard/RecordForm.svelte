<script context="module" lang="ts">
  export type RecordInput = {
    assetId: string;
    year: number;
    month: number;
    quantity: number;
    amount: number;
    note: string;
    /** Catatan lama di bulan yang sama yang digantikan oleh catatan ini. */
    replaceIds: string[];
  };
</script>

<script lang="ts">
  import MoneyInput from '$lib/components/ui/MoneyInput.svelte';
  import { MONTHS_LONG, currencyPrefix, formatMoney, formatPercent, formatPeriod } from '$lib/utils/format';

  export let categories: any[] = [];
  export let assets: any[] = [];
  /** Riwayat per aset, urut dari yang terbaru. */
  export let historiesByAssetId: Record<string, any[]> = {};
  export let assetId = '';
  /** Jumlah aset setelah ini dalam antrean update bulanan. */
  export let remaining = 0;
  export let onSave: (input: RecordInput) => Promise<string | null>;
  export let onSkip: () => void;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const years = Array.from({ length: 12 }, (_, i) => currentYear + 1 - i);

  let year = currentYear;
  let month = currentMonth;
  let amount: number | null = null;
  let quantity = '1';
  let note = '';
  let depreciated = false;
  let saving = false;
  let error = '';

  $: asset = assets.find((item) => String(item.id) === String(assetId)) ?? null;
  $: histories = historiesByAssetId[String(assetId)] ?? [];
  $: latest = histories[0] ?? null;
  $: sameMonth = histories.filter((row) => Number(row.year) === year && Number(row.month) === month);
  $: latestAmount = latest ? Number(latest.value_in_currency) || 0 : 0;
  $: change = latest && !sameMonth.length && amount !== null ? amount - latestAmount : null;

  // Hanya isi ulang saat aset berganti, bukan tiap kali data riwayat berubah.
  $: prefill(assetId);

  function prefill(id: string) {
    const target = assets.find((item) => String(item.id) === String(id));
    const last = (historiesByAssetId[String(id)] ?? [])[0];
    const rate = Number(target?.depreciation_rate) || 0;
    const isCurrent = Boolean(last) && Number(last.year) === currentYear && Number(last.month) === currentMonth;

    year = currentYear;
    month = currentMonth;
    error = '';
    note = isCurrent ? (last.note ?? '') : '';
    quantity = last ? String(last.value ?? '1') : '1';
    depreciated = Boolean(last) && rate > 0 && !isCurrent;
    if (!last) amount = null;
    else if (depreciated) amount = Math.trunc(Number(last.value_in_currency) * (1 - rate / 100));
    else amount = Number(last.value_in_currency) || 0;
  }

  /** Koma atau titik dianggap desimal; maksimal 8 angka di belakang koma. */
  function parseQuantity(raw: string): number | null {
    const text = raw.trim().replaceAll(',', '.');
    if (!/^\d*\.?\d+$|^\d+\.$/.test(text)) return null;
    const [whole, decimals = ''] = text.split('.');
    return Number(`${whole || '0'}.${decimals.slice(0, 8) || '0'}`);
  }

  async function submit() {
    if (saving) return;
    const parsedQuantity = parseQuantity(quantity);
    if (!asset) error = 'Pilih aset dulu.';
    else if (amount === null) error = 'Nilai wajib diisi. Isi 0 kalau asetnya sudah habis atau terjual.';
    else if (parsedQuantity === null) error = 'Jumlah unit harus berupa angka, mis. 1 atau 0,25.';
    else {
      saving = true;
      error =
        (await onSave({
          assetId: String(asset.id),
          year,
          month,
          quantity: parsedQuantity,
          amount,
          note: note.trim(),
          replaceIds: sameMonth.map((row) => String(row.id))
        })) ?? '';
      saving = false;
    }
  }
</script>

<form class="ui-form" on:submit|preventDefault={submit} novalidate>
  <div class="ui-field">
    <label class="ui-label" for="record-asset">Aset</label>
    <select id="record-asset" class="ui-input" bind:value={assetId}>
      <option value="" disabled>Pilih aset</option>
      {#each categories as category (category.id)}
        {@const options = assets.filter((item) => item.category_id === category.id)}
        {#if options.length > 0}
          <optgroup label={category.name}>
            {#each options as option (option.id)}
              <option value={String(option.id)}>{option.name}</option>
            {/each}
          </optgroup>
        {/if}
      {/each}
    </select>
  </div>

  <div class="ui-field">
    <label class="ui-label" for="record-amount">Nilai sekarang</label>
    <span class="ui-affix amount" class:ui-affix--pre={asset?.currency === 'IDR' || !asset} class:ui-affix--pre-wide={asset && asset.currency !== 'IDR'}>
      <span class="ui-affix__pre" aria-hidden="true">{currencyPrefix(asset?.currency).trim()}</span>
      <MoneyInput id="record-amount" autofocusOnOpen bind:value={amount} />
    </span>
    {#if latest}
      <p class="ui-help">
        Terakhir {formatMoney(latestAmount, asset?.currency)} ({formatPeriod(latest.year, latest.month)}).
        {#if change}
          <span class="ui-num">
            Berubah {change > 0 ? '+' : ''}{formatMoney(change, asset?.currency)}{latestAmount
              ? ` (${change > 0 ? '+' : ''}${formatPercent((change / latestAmount) * 100)})`
              : ''}.
          </span>
        {/if}
        {#if depreciated}Sudah dikurangi depresiasi {formatPercent(Number(asset?.depreciation_rate), 2)}.{/if}
      </p>
    {/if}
  </div>

  <div class="ui-row-2">
    <div class="ui-field">
      <label class="ui-label" for="record-month">Bulan</label>
      <select id="record-month" class="ui-input" bind:value={month}>
        {#each MONTHS_LONG as label, index}
          <option value={index + 1}>{label}</option>
        {/each}
      </select>
    </div>
    <div class="ui-field">
      <label class="ui-label" for="record-year">Tahun</label>
      <select id="record-year" class="ui-input" bind:value={year}>
        {#each years as option}
          <option value={option}>{option}</option>
        {/each}
      </select>
    </div>
  </div>

  {#if sameMonth.length > 0}
    <p class="ui-notice ui-notice--warn">
      Sudah ada catatan {formatPeriod(year, month)} sebesar
      {formatMoney(Number(sameMonth[0].value_in_currency), asset?.currency)}. Menyimpan akan menggantinya.
    </p>
  {/if}

  <div class="ui-field">
    <label class="ui-label" for="record-qty">Jumlah unit</label>
    <input id="record-qty" class="ui-input ui-num" type="text" inputmode="decimal" aria-describedby="record-qty-help" bind:value={quantity} />
    <p class="ui-help" id="record-qty-help">Gram, lot, koin, dan sejenisnya. Biarkan 1 kalau tidak dihitung per unit.</p>
  </div>

  <div class="ui-field">
    <label class="ui-label" for="record-note">Catatan <span class="ui-label__optional">(opsional)</span></label>
    <input id="record-note" class="ui-input" type="text" bind:value={note} />
  </div>

  {#if error}<p class="ui-notice ui-notice--danger" role="alert">{error}</p>{/if}

  <div class="ui-actions">
    <button type="button" class="ui-btn" on:click={onSkip}>{remaining > 0 ? 'Lewati' : 'Batal'}</button>
    <button type="submit" class="ui-btn ui-btn--primary" disabled={saving} aria-busy={saving}>
      {#if saving}<span class="ui-spinner" aria-hidden="true"></span>{/if}
      {remaining > 0 ? 'Simpan & lanjut' : 'Simpan'}
    </button>
  </div>
</form>

<style>
  .amount :global(.ui-input) {
    min-height: 3.25rem;
    font-size: 1.25rem;
    font-weight: 650;
  }
</style>
