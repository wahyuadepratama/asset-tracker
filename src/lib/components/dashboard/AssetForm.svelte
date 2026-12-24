<script lang="ts">
  import { CURRENCIES } from '$lib/utils/exchange-rates';

  export let categories: any[] = [];
  export let initialCategoryId = '';
  export let onSave: (input: {
    name: string;
    description: string;
    categoryId: string;
    currency: string;
    depreciationRate: number;
  }) => Promise<string | null>;
  export let onClose: () => void;

  let name = '';
  let description = '';
  let categoryId = initialCategoryId;
  let currency = 'IDR';
  let depreciation = '';
  let saving = false;
  let error = '';

  async function submit() {
    if (saving) return;
    const depreciationRate = Number(depreciation.replace('%', '').replace(',', '.').trim());
    if (!name.trim()) error = 'Nama aset wajib diisi.';
    else if (!categoryId) error = 'Pilih kategori dulu.';
    else if (!Number.isFinite(depreciationRate) || depreciationRate < 0 || depreciationRate > 100)
      error = 'Depresiasi harus angka antara 0 dan 100.';
    else {
      saving = true;
      error =
        (await onSave({ name: name.trim(), description: description.trim(), categoryId, currency, depreciationRate })) ?? '';
      saving = false;
    }
  }
</script>

<form class="ui-form" on:submit|preventDefault={submit} novalidate>
  <div class="ui-field">
    <label class="ui-label" for="asset-name">Nama aset</label>
    <input id="asset-name" class="ui-input" type="text" placeholder="mis. Rekening BCA" data-autofocus bind:value={name} />
  </div>

  <div class="row">
    <div class="ui-field">
      <label class="ui-label" for="asset-category">Kategori</label>
      <select id="asset-category" class="ui-input" bind:value={categoryId}>
        <option value="" disabled>Pilih kategori</option>
        {#each categories as category (category.id)}
          <option value={category.id}>{category.name}</option>
        {/each}
      </select>
    </div>
    <div class="ui-field">
      <label class="ui-label" for="asset-currency">Mata uang</label>
      <select id="asset-currency" class="ui-input" bind:value={currency}>
        {#each CURRENCIES as code}
          <option value={code}>{code}</option>
        {/each}
      </select>
    </div>
  </div>

  <div class="ui-field">
    <label class="ui-label" for="asset-desc">Deskripsi <span class="ui-label__optional">(opsional)</span></label>
    <input id="asset-desc" class="ui-input" type="text" bind:value={description} />
  </div>

  <div class="ui-field">
    <label class="ui-label" for="asset-depreciation">
      Depresiasi per bulan <span class="ui-label__optional">(opsional)</span>
    </label>
    <span class="ui-affix ui-affix--post">
      <input
        id="asset-depreciation"
        class="ui-input"
        type="text"
        inputmode="decimal"
        placeholder="0"
        aria-describedby="asset-depreciation-help"
        bind:value={depreciation}
      />
      <span class="ui-affix__post" aria-hidden="true">%</span>
    </span>
    <p class="ui-help" id="asset-depreciation-help">Contoh: mobil 1,5%, laptop 1,6%, HP 2,8%.</p>
  </div>

  {#if error}<p class="ui-notice ui-notice--danger" role="alert">{error}</p>{/if}

  <div class="ui-actions">
    <button type="button" class="ui-btn" on:click={onClose}>Batal</button>
    <button type="submit" class="ui-btn ui-btn--primary" disabled={saving} aria-busy={saving}>
      {#if saving}<span class="ui-spinner" aria-hidden="true"></span>{/if}
      Simpan &amp; isi nilai
    </button>
  </div>
</form>

<style>
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 6.5rem;
    gap: 0.75rem;
  }
</style>
