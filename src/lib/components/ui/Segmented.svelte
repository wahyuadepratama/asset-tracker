<script lang="ts">
  export let options: { value: string; label: string }[] = [];
  export let value = '';
  export let label = '';
  export let onChange: (value: string) => void = () => {};

  const name = `segmented-${Math.random().toString(36).slice(2, 9)}`;
</script>

<fieldset class="segmented">
  <legend class="ui-sr">{label}</legend>
  {#each options as option (option.value)}
    <label class="segmented__item" class:segmented__item--on={value === option.value}>
      <input
        class="ui-sr"
        type="radio"
        {name}
        value={option.value}
        checked={value === option.value}
        on:change={() => {
          value = option.value;
          onChange(option.value);
        }}
      />
      {option.label}
    </label>
  {/each}
</fieldset>

<style>
  .segmented {
    display: flex;
    min-width: 0;
    margin: 0;
    padding: 0.1875rem;
    border: none;
    border-radius: var(--ui-radius-sm);
    background: #eceff4;
  }

  .segmented__item {
    position: relative;
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 2.375rem;
    padding: 0 0.25rem;
    border-radius: 0.5rem;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--ui-text-2);
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s, color 0.15s;
    -webkit-tap-highlight-color: transparent;
  }

  .segmented__item--on {
    background: var(--ui-surface);
    color: var(--ui-text);
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.12);
  }

  @media (min-width: 720px) {
    .segmented__item {
      padding: 0 0.75rem;
    }
  }

  .segmented__item:has(:focus-visible) {
    outline: 2px solid var(--ui-primary);
    outline-offset: 1px;
  }
</style>
