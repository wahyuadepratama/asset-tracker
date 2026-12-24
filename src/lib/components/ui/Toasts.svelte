<script lang="ts">
  import Icon from '@iconify/svelte';
  import { fly } from 'svelte/transition';
  import { dismissToast, toasts } from '$lib/stores/toast';
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each $toasts as toast (toast.id)}
    <div class="toast" class:toast--error={toast.kind === 'error'} transition:fly={{ y: 12, duration: 180 }}>
      <Icon icon={toast.kind === 'error' ? 'mdi:alert-circle' : 'mdi:check-circle'} width="20" height="20" />
      <span class="toast__text">{toast.message}</span>
      <button type="button" class="toast__close" on:click={() => dismissToast(toast.id)} aria-label="Tutup notifikasi">
        <Icon icon="mdi:close" width="18" height="18" />
      </button>
    </div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    left: 1rem;
    right: 1rem;
    bottom: calc(var(--ui-nav-height) + env(safe-area-inset-bottom) + 1rem);
    z-index: 80;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    pointer-events: none;
  }

  .toast {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    width: 100%;
    max-width: 26rem;
    padding: 0.375rem 0.375rem 0.375rem 0.875rem;
    border-radius: 0.75rem;
    background: #0f172a;
    color: #fff;
    font-size: 0.875rem;
    line-height: 1.45;
    box-shadow: var(--ui-shadow-pop);
    pointer-events: auto;
  }

  .toast :global(svg) {
    flex-shrink: 0;
    color: #4ade80;
  }

  .toast--error :global(svg) {
    color: #fca5a5;
  }

  .toast__text {
    flex: 1;
    min-width: 0;
    padding: 0.375rem 0;
  }

  .toast__close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    border: none;
    border-radius: 0.5rem;
    background: transparent;
    cursor: pointer;
  }

  .toast .toast__close :global(svg) {
    color: #cbd5e1;
  }

  .toast__close:focus-visible {
    outline: 2px solid #93c5fd;
  }

  @media (min-width: 1024px) {
    .toasts {
      left: auto;
      right: 1.5rem;
      bottom: 1.5rem;
      align-items: flex-end;
    }

    .toast {
      width: auto;
      min-width: 18rem;
    }
  }
</style>
