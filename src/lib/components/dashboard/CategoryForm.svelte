<script lang="ts">
  /** Mode edit jika `category` diisi. Status hutang hanya bisa diatur saat membuat kategori. */
  export let category: any = null;
  export let onSave: (input: { name: string; description: string; isLiability: boolean }) => Promise<string | null>;
  export let onClose: () => void;

  let name: string = category?.name ?? '';
  let description: string = category?.description ?? '';
  let isLiability = Boolean(category?.is_liability);
  let saving = false;
  let error = '';

  async function submit() {
    if (saving) return;
    if (!name.trim()) {
      error = 'Nama kategori wajib diisi.';
      return;
    }
    saving = true;
    error = (await onSave({ name: name.trim(), description: description.trim(), isLiability })) ?? '';
    saving = false;
  }
</script>

<form class="ui-form" on:submit|preventDefault={submit} novalidate>
  <div class="ui-field">
    <label class="ui-label" for="category-name">Nama kategori</label>
    <input id="category-name" class="ui-input" type="text" placeholder="mis. Saham & Reksa Dana" data-autofocus bind:value={name} />
  </div>
  <div class="ui-field">
    <label class="ui-label" for="category-desc">Deskripsi <span class="ui-label__optional">(opsional)</span></label>
    <input id="category-desc" class="ui-input" type="text" bind:value={description} />
  </div>

  {#if !category}
    <label class="toggle">
      <span>
        <span class="toggle__title">Ini kategori hutang</span>
        <span class="ui-help">Nilainya akan mengurangi net worth.</span>
      </span>
      <input class="ui-sr" type="checkbox" role="switch" bind:checked={isLiability} />
      <span class="toggle__track" aria-hidden="true"></span>
    </label>
  {/if}

  {#if error}<p class="ui-notice ui-notice--danger" role="alert">{error}</p>{/if}

  <div class="ui-actions">
    <button type="button" class="ui-btn" on:click={onClose}>Batal</button>
    <button type="submit" class="ui-btn ui-btn--primary" disabled={saving} aria-busy={saving}>
      {#if saving}<span class="ui-spinner" aria-hidden="true"></span>{/if}
      {category ? 'Simpan perubahan' : 'Tambah kategori'}
    </button>
  </div>
</form>

<style>
  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.75rem;
    border: 1px solid var(--ui-border);
    border-radius: var(--ui-radius-sm);
    cursor: pointer;
  }

  .toggle__title {
    display: block;
    font-size: 0.875rem;
    font-weight: 600;
  }

  .toggle__track {
    position: relative;
    flex-shrink: 0;
    width: 2.75rem;
    height: 1.625rem;
    border-radius: 999px;
    background: #8b97a8;
    transition: background-color 0.18s;
  }

  .toggle__track::after {
    content: '';
    position: absolute;
    top: 0.1875rem;
    left: 0.1875rem;
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.18s;
  }

  .toggle input:checked + .toggle__track {
    background: var(--ui-primary);
  }

  .toggle input:checked + .toggle__track::after {
    transform: translateX(1.125rem);
  }

  .toggle:has(:focus-visible) {
    outline: 2px solid var(--ui-primary);
    outline-offset: 2px;
  }
</style>
