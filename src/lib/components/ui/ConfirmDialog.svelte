<script context="module" lang="ts">
  export type ConfirmRequest = {
    title: string;
    message: string;
    confirmLabel: string;
    resolve: (confirmed: boolean) => void;
  };
</script>

<script lang="ts">
  import Modal from '$lib/components/Modal.svelte';

  export let request: ConfirmRequest | null = null;

  function answer(confirmed: boolean) {
    const current = request;
    request = null;
    current?.resolve(confirmed);
  }
</script>

<Modal show={request !== null} title={request?.title ?? ''} onClose={() => answer(false)}>
  <p class="message">{request?.message ?? ''}</p>
  <div class="ui-actions">
    <button type="button" class="ui-btn" data-autofocus on:click={() => answer(false)}>Batal</button>
    <button type="button" class="ui-btn ui-btn--danger" on:click={() => answer(true)}>
      {request?.confirmLabel ?? 'Hapus'}
    </button>
  </div>
</Modal>

<style>
  .message {
    margin: 0 0 0.75rem;
    font-size: 0.9375rem;
    line-height: 1.55;
    color: var(--ui-text-2);
  }
</style>
