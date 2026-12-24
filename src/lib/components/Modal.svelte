<script lang="ts">
  import Icon from '@iconify/svelte';

  /** Dialog di desktop, bottom sheet di mobile. Fokus, Esc, dan latar inert ditangani <dialog> bawaan browser. */
  export let show = false;
  export let title = '';
  export let subtitle = '';
  export let onClose = () => {};

  const titleId = `modal-title-${Math.random().toString(36).slice(2, 9)}`;
  let pressedBackdrop = false;

  function openDialog(node: HTMLDialogElement) {
    const previousFocus = document.activeElement as HTMLElement | null;
    node.showModal();
    // Di layar sentuh jangan langsung fokus ke input, supaya keyboard tidak menutupi sheet.
    const target = matchMedia('(pointer: fine)').matches
      ? node.querySelector<HTMLElement>('[data-autofocus]')
      : null;
    (target ?? node).focus();

    return {
      destroy() {
        node.close();
        if (previousFocus?.isConnected) previousFocus.focus();
      }
    };
  }

  function handleNativeClose(event: Event) {
    if ((event.currentTarget as HTMLElement).isConnected) onClose();
  }
</script>

{#if show}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <dialog
    class="modal"
    aria-labelledby={titleId}
    tabindex="-1"
    use:openDialog
    on:cancel|preventDefault={onClose}
    on:close={handleNativeClose}
    on:pointerdown={(event) => (pressedBackdrop = event.target === event.currentTarget)}
    on:click={(event) => {
      if (pressedBackdrop && event.target === event.currentTarget) onClose();
    }}
  >
    <div class="modal__panel">
      <header class="modal__head">
        <div class="modal__heading">
          <h2 class="modal__title" id={titleId}>{title}</h2>
          {#if subtitle}<p class="modal__subtitle">{subtitle}</p>{/if}
        </div>
        <button type="button" class="ui-btn ui-btn--ghost ui-btn--icon modal__close" on:click={onClose} aria-label="Tutup">
          <Icon icon="mdi:close" width="22" height="22" />
        </button>
      </header>
      <div class="modal__body">
        <slot />
      </div>
    </div>
  </dialog>
{/if}

<style>
  :global(html:has(dialog[open])) {
    overflow: hidden;
  }

  .modal {
    width: 100%;
    max-width: 100%;
    max-height: 92dvh;
    margin: auto 0 0;
    padding: 0;
    border: none;
    border-radius: 1.25rem 1.25rem 0 0;
    background: var(--ui-surface);
    color: var(--ui-text);
    font-family: var(--ui-font);
    box-shadow: var(--ui-shadow-pop);
    overflow: hidden;
    animation: sheet-in 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  .modal:focus {
    outline: none;
  }

  .modal::backdrop {
    background: rgba(15, 23, 42, 0.45);
    animation: fade-in 0.2s ease-out;
  }

  .modal__panel {
    display: flex;
    flex-direction: column;
    max-height: 92dvh;
  }

  .modal__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 1.125rem 0.625rem 0.75rem 1.25rem;
  }

  .modal__heading {
    min-width: 0;
  }

  .modal__title {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 700;
    line-height: 1.35;
    letter-spacing: -0.015em;
    overflow-wrap: anywhere;
  }

  .modal__subtitle {
    margin: 0.2rem 0 0;
    font-size: 0.8125rem;
    line-height: 1.5;
    color: var(--ui-text-3);
  }

  .modal__close {
    margin-top: -0.5rem;
  }

  .modal__body {
    padding: 0.25rem 1.25rem 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  @keyframes sheet-in {
    from {
      transform: translateY(2.5rem);
      opacity: 0;
    }
  }

  @keyframes pop-in {
    from {
      transform: translateY(0.5rem) scale(0.98);
      opacity: 0;
    }
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }
  }

  @media (min-width: 720px) {
    .modal {
      width: min(29rem, calc(100% - 2rem));
      max-height: 88dvh;
      margin: auto;
      border-radius: 1.25rem;
      animation-name: pop-in;
      animation-duration: 0.18s;
    }

    .modal__panel {
      max-height: 88dvh;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .modal,
    .modal::backdrop {
      animation: none;
    }
  }
</style>
