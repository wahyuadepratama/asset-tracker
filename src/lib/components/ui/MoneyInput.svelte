<script lang="ts">
  import { groupThousands, normalizePastedNumber, numberToGrouped, parseGrouped } from '$lib/utils/format';

  /** Input nominal dengan pemisah ribuan otomatis. Nilai yang di-bind tetap number (null jika kosong). */
  export let value: number | null = null;
  export let id: string | undefined = undefined;
  export let placeholder = '0';
  export let ariaLabel: string | undefined = undefined;
  export let autofocusOnOpen = false;
  export let onInput: (value: number | null) => void = () => {};

  let inputEl: HTMLInputElement;
  let display = numberToGrouped(value);

  $: syncFromValue(value);

  function syncFromValue(next: number | null) {
    if (parseGrouped(display) !== next) display = numberToGrouped(next);
  }

  function handleInput(event: Event) {
    const { inputType, data } = event as InputEvent;
    let raw = inputEl.value;
    let caret = inputEl.selectionStart ?? raw.length;

    if (inputType === 'insertFromPaste' || inputType === 'insertFromDrop') {
      raw = normalizePastedNumber(raw);
      caret = raw.length;
    } else if (data === '.') {
      // Titik dari keypad angka dianggap koma desimal; titik ribuan sudah ditambahkan otomatis.
      raw = `${raw.slice(0, caret - 1)},${raw.slice(caret)}`;
    }

    const significantRight = raw.slice(caret).replace(/[^\d,]/g, '').length;
    const formatted = groupThousands(raw);

    display = formatted;
    inputEl.value = formatted;

    let position = formatted.length;
    for (let left = significantRight; left > 0 && position > 0; position--) {
      if (formatted[position - 1] !== '.') left--;
    }
    // Jangan berhenti tepat setelah titik ribuan, supaya backspace selalu menghapus angka.
    if (formatted[position - 1] === '.') position--;
    inputEl.setSelectionRange(position, position);

    value = parseGrouped(formatted);
    onInput(value);
  }
</script>

<input
  bind:this={inputEl}
  {id}
  class="ui-input ui-num"
  type="text"
  inputmode="decimal"
  autocomplete="off"
  {placeholder}
  aria-label={ariaLabel}
  data-autofocus={autofocusOnOpen ? '' : undefined}
  value={display}
  on:input={handleInput}
/>
