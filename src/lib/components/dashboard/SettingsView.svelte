<script lang="ts">
  import Icon from '@iconify/svelte';
  import MoneyInput from '$lib/components/ui/MoneyInput.svelte';
  import { BASE_CURRENCY, CURRENCIES, fetchLatestRates, type ExchangeRates } from '$lib/utils/exchange-rates';

  export let assets: any[] = [];
  export let rates: ExchangeRates = {};
  export let updatedAt = '';
  export let onSave: (rates: ExchangeRates) => Promise<string | null>;

  const usedCurrencies = assets.map((asset) => String(asset.currency || BASE_CURRENCY));
  const currencies = [...new Set([...CURRENCIES, ...usedCurrencies])]
    .filter((currency) => currency !== BASE_CURRENCY)
    .map((code) => ({ code, count: usedCurrencies.filter((item) => item === code).length }))
    .sort((a, b) => Number(b.count > 0) - Number(a.count > 0));

  let draft: Record<string, number | null> = Object.fromEntries(
    currencies.map(({ code }) => [code, rates[code] ?? null])
  );
  let saving = false;
  let error = '';
  let syncing = false;
  let syncInfo = '';

  $: dirty = currencies.some(({ code }) => (draft[code] || null) !== (rates[code] ?? null));
  $: updatedLabel = updatedAt ? formatDate(updatedAt) : '';

  function formatDate(value: string) {
    return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /** Hanya mengisi form; kurs baru dipakai setelah pengguna menekan Simpan. */
  async function sync() {
    if (syncing) return;
    syncing = true;
    error = '';
    syncInfo = '';
    try {
      const latest = await fetchLatestRates(currencies.map(({ code }) => code));
      draft = { ...draft, ...latest.rates };
      const missing = currencies.filter(({ code }) => !latest.rates[code]).map(({ code }) => code);
      syncInfo =
        `Kurs per ${formatDate(latest.date)} dari Bank Sentral Eropa. ` +
        (dirtyAgainst(draft) ? 'Periksa, lalu tekan Simpan kurs.' : 'Kurs Anda sudah yang terbaru.') +
        (missing.length ? ` ${missing.join(', ')} tidak tersedia, isi manual.` : '');
    } catch (err) {
      console.error('Failed to fetch exchange rates:', err);
      error = 'Kurs terbaru gagal diambil. Coba lagi, atau isi manual.';
    } finally {
      syncing = false;
    }
  }

  function dirtyAgainst(values: Record<string, number | null>) {
    return currencies.some(({ code }) => (values[code] || null) !== (rates[code] ?? null));
  }

  async function submit() {
    if (saving || !dirty) return;
    saving = true;
    const next: ExchangeRates = {};
    for (const [code, rate] of Object.entries(draft)) if (rate) next[code] = rate;
    error = (await onSave(next)) ?? '';
    if (!error) syncInfo = '';
    saving = false;
  }
</script>

<section class="ui-card settings">
  <div class="ui-card__head">
    <div>
      <h2 class="ui-card__title">Kurs mata uang</h2>
      <p class="ui-card__hint">
        Dipakai untuk mengubah aset valas ke rupiah di semua total dan grafik, termasuk bulan-bulan sebelumnya.
      </p>
    </div>
    <button type="button" class="ui-btn ui-btn--soft" disabled={syncing || saving} aria-busy={syncing} on:click={sync}>
      {#if syncing}
        <span class="ui-spinner" aria-hidden="true"></span>
      {:else}
        <Icon icon="mdi:sync" width="18" height="18" />
      {/if}
      Ambil kurs terbaru
    </button>
  </div>

  <form class="ui-form" on:submit|preventDefault={submit} novalidate>
    {#each currencies as { code, count } (code)}
      <div class="rate">
        <label for={`rate-${code}`}>
          <strong>1 {code}</strong>
          <span class="ui-help">{count > 0 ? `Dipakai ${count} aset` : 'Belum dipakai'}</span>
        </label>
        <span class="ui-affix ui-affix--pre">
          <span class="ui-affix__pre" aria-hidden="true">Rp</span>
          <MoneyInput id={`rate-${code}`} placeholder="Belum diisi" bind:value={draft[code]} />
        </span>
      </div>
    {/each}

    {#if syncInfo}<p class="ui-notice" role="status">{syncInfo}</p>{/if}
    {#if error}<p class="ui-notice ui-notice--danger" role="alert">{error}</p>{/if}

    <div class="foot">
      <p class="ui-help">{updatedLabel ? `Terakhir diubah ${updatedLabel}` : 'Kurs belum pernah diisi'}</p>
      <button type="submit" class="ui-btn ui-btn--primary" disabled={!dirty || saving} aria-busy={saving}>
        {#if saving}<span class="ui-spinner" aria-hidden="true"></span>{/if}
        Simpan kurs
      </button>
    </div>
  </form>
</section>

<style>
  .settings {
    width: 100%;
    max-width: 40rem;
  }

  .rate {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
    align-items: center;
    gap: 1rem;
  }

  .rate strong {
    display: block;
    font-size: 0.9375rem;
    font-weight: 650;
  }

  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding-top: 1rem;
    border-top: 1px solid var(--ui-border);
  }
</style>
