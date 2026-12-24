<script lang="ts">
  import '../../global.css';
  import '$lib/styles/dashboard.css';
  import Icon from '@iconify/svelte';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { getCurrentUser, logout } from '$lib/supabase/auth';
  import Modal from '$lib/components/Modal.svelte';
  import Toasts from '$lib/components/ui/Toasts.svelte';
  import {
    DASHBOARD_VIEWS,
    SETTINGS_VIEW,
    dashboardCommands,
    dashboardHref,
    dashboardTitle,
    parseDashboardView,
    type DashboardCommands
  } from '$lib/stores/dashboard';

  let currentUser: any = null;
  let email = '';
  let addMenuOpen = false;
  let accountOpen = false;

  $: activeView = parseDashboardView($page.url.searchParams.get('view'));
  $: activeTitle = dashboardTitle(activeView);

  onMount(async () => {
    const { user } = await getCurrentUser();
    if (!user) {
      goto('/login');
      return;
    }
    currentUser = user;
    email = user.email ?? '';
  });

  async function handleLogout() {
    accountOpen = false;
    await logout();
    goto('/login');
  }

  const ADD_ACTIONS: { command: keyof DashboardCommands; icon: string; title: string; text: string }[] = [
    { command: 'recordValue', icon: 'mdi:pencil-plus-outline', title: 'Catat nilai', text: 'Update nilai aset yang sudah ada' },
    { command: 'addAsset', icon: 'mdi:wallet-plus-outline', title: 'Aset baru', text: 'Rekening, saham, rumah, cicilan, dan lainnya' },
    { command: 'addCategory', icon: 'mdi:folder-plus-outline', title: 'Kategori baru', text: 'Kelompok untuk mengatur aset Anda' }
  ];

  function runCommand(command: keyof DashboardCommands) {
    addMenuOpen = false;
    $dashboardCommands?.[command]();
  }
</script>

<div class="app-shell">
  <aside class="sidebar">
    <div class="brand">
      <span class="brand__mark" aria-hidden="true">AT</span>
      <span class="brand__name">Asset Tracker</span>
    </div>

    <nav class="sidebar__nav" aria-label="Navigasi utama">
      {#each DASHBOARD_VIEWS as view (view.id)}
        <a class="nav-link" href={dashboardHref(view.id)} aria-current={activeView === view.id ? 'page' : undefined}>
          <Icon icon={view.icon} width="20" height="20" />
          {view.label}
        </a>
      {/each}
    </nav>

    <div class="sidebar__user">
      <a
        class="nav-link sidebar__settings"
        href={dashboardHref(SETTINGS_VIEW.id)}
        aria-current={activeView === SETTINGS_VIEW.id ? 'page' : undefined}
      >
        <Icon icon={SETTINGS_VIEW.icon} width="20" height="20" />
        {SETTINGS_VIEW.label}
      </a>
      <span class="sidebar__email">{email || 'Memuat...'}</span>
      <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" on:click={handleLogout}>
        <Icon icon="mdi:logout" width="18" height="18" />
        Keluar
      </button>
    </div>
  </aside>

  <div class="content">
    <header class="topbar">
      <div class="topbar__inner">
        <h1 class="topbar__title">{activeTitle}</h1>
        <button
          type="button"
          class="ui-btn ui-btn--primary topbar__add"
          disabled={!$dashboardCommands}
          on:click={() => (addMenuOpen = true)}
        >
          <Icon icon="mdi:plus" width="20" height="20" />
          Tambah
        </button>
        <button type="button" class="avatar" aria-label="Akun" on:click={() => (accountOpen = true)}>
          {#if email}
            {email[0].toUpperCase()}
          {:else}
            <Icon icon="mdi:account-outline" width="20" height="20" />
          {/if}
        </button>
      </div>
    </header>

    <main>
      <slot {currentUser} />
    </main>
  </div>

  <nav class="tabbar" aria-label="Navigasi utama">
    {#each DASHBOARD_VIEWS as view, index (view.id)}
      {#if index === 2}
        <button
          type="button"
          class="tabbar__add"
          aria-label="Tambah"
          disabled={!$dashboardCommands}
          on:click={() => (addMenuOpen = true)}
        >
          <span><Icon icon="mdi:plus" width="26" height="26" /></span>
        </button>
      {/if}
      <a class="tabbar__link" href={dashboardHref(view.id)} aria-current={activeView === view.id ? 'page' : undefined}>
        <Icon icon={view.icon} width="24" height="24" />
        <span>{view.label}</span>
      </a>
    {/each}
  </nav>

  <Modal show={addMenuOpen} title="Tambah" onClose={() => (addMenuOpen = false)}>
    <ul class="add-menu">
      {#each ADD_ACTIONS as action (action.command)}
        <li>
          <button type="button" on:click={() => runCommand(action.command)}>
            <span class="add-menu__icon"><Icon icon={action.icon} width="22" height="22" /></span>
            <span>
              <strong>{action.title}</strong>
              <small>{action.text}</small>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  </Modal>

  <Modal show={accountOpen} title="Akun" subtitle={email} onClose={() => (accountOpen = false)}>
    <div class="ui-actions">
      <a class="ui-btn account__link" href={dashboardHref(SETTINGS_VIEW.id)} on:click={() => (accountOpen = false)}>
        <Icon icon={SETTINGS_VIEW.icon} width="20" height="20" />
        {SETTINGS_VIEW.label}
      </a>
      <button type="button" class="ui-btn" on:click={handleLogout}>
        <Icon icon="mdi:logout" width="20" height="20" />
        Keluar
      </button>
    </div>
  </Modal>

  <Toasts />
</div>

<style>
  :global(body:has(> div > .app-shell)) {
    margin: 0;
    background: var(--ui-bg);
  }

  .app-shell,
  .app-shell :global(*),
  .app-shell :global(*::before),
  .app-shell :global(*::after) {
    box-sizing: border-box;
  }

  .app-shell {
    --page-gutter: 1rem;
    --topbar-height: 3.5rem;
    min-height: 100dvh;
    background: var(--ui-bg);
    color: var(--ui-text);
    font-family: var(--ui-font);
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    -webkit-text-size-adjust: 100%;
  }

  .sidebar {
    display: none;
  }

  .content {
    min-width: 0;
  }

  .topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--ui-bg);
  }

  .topbar__inner {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    height: var(--topbar-height);
    max-width: 78rem;
    margin: 0 auto;
    padding: 0 var(--page-gutter);
  }

  .topbar__title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 1.25rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .topbar__add {
    display: none;
  }

  .avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    margin-right: -0.25rem;
    padding: 0;
    border: 0.25rem solid var(--ui-bg);
    border-radius: 50%;
    background: #dfe5ee;
    color: var(--ui-text);
    font: inherit;
    font-size: 0.875rem;
    font-weight: 700;
    cursor: pointer;
  }

  main {
    max-width: 78rem;
    margin: 0 auto;
    padding: 0.25rem var(--page-gutter) calc(var(--ui-nav-height) + env(safe-area-inset-bottom) + 1.5rem);
  }

  .tabbar {
    position: fixed;
    inset: auto 0 0;
    z-index: 50;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    padding: 0 max(0.25rem, calc((100% - 32rem) / 2)) env(safe-area-inset-bottom);
    border-top: 1px solid var(--ui-border);
    background: var(--ui-surface);
  }

  .tabbar__link,
  .tabbar__add {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.125rem;
    height: var(--ui-nav-height);
    -webkit-tap-highlight-color: transparent;
  }

  .tabbar__link {
    color: var(--ui-text-3);
    font-size: clamp(0.65625rem, 2.9vw, 0.75rem);
    font-weight: 500;
    text-decoration: none;
  }

  .tabbar__link[aria-current='page'] {
    color: var(--ui-primary);
    font-weight: 650;
  }

  .tabbar__add {
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
  }

  .tabbar__add span {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3rem;
    height: 3rem;
    border-radius: 1rem;
    background: var(--ui-primary);
    color: #fff;
    transition: background-color 0.15s;
  }

  .tabbar__add:active span {
    background: var(--ui-primary-hover);
  }

  .tabbar__add:disabled span {
    opacity: 0.5;
  }

  .avatar:focus-visible,
  .nav-link:focus-visible,
  .tabbar__link:focus-visible,
  .tabbar__add:focus-visible,
  .add-menu button:focus-visible {
    outline: 2px solid var(--ui-primary);
    outline-offset: -2px;
  }

  .account__link {
    text-decoration: none;
  }

  .add-menu {
    margin: 0 -0.5rem;
    padding: 0 0 max(1rem, env(safe-area-inset-bottom));
    list-style: none;
  }

  .add-menu button {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    width: 100%;
    padding: 0.75rem 0.5rem;
    border: none;
    border-radius: 0.75rem;
    background: none;
    color: var(--ui-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .add-menu button:hover {
    background: var(--ui-surface-2);
  }

  .add-menu strong,
  .add-menu small {
    display: block;
  }

  .add-menu strong {
    font-size: 0.9375rem;
    font-weight: 650;
  }

  .add-menu small {
    font-size: 0.8125rem;
    color: var(--ui-text-3);
  }

  .add-menu__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.75rem;
    background: var(--ui-primary-soft);
    color: var(--ui-primary);
  }

  @media (min-width: 720px) {
    .app-shell {
      --page-gutter: 1.5rem;
    }
  }

  @media (min-width: 1024px) {
    .app-shell {
      --page-gutter: 2rem;
      --topbar-height: 4.5rem;
      display: grid;
      grid-template-columns: 14.5rem minmax(0, 1fr);
    }

    .sidebar {
      position: sticky;
      top: 0;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      height: 100dvh;
      padding: 1.25rem 0.75rem;
      border-right: 1px solid var(--ui-border);
      background: var(--ui-surface);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      padding: 0 0.5rem;
    }

    .brand__mark {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 2rem;
      height: 2rem;
      border-radius: 0.5rem;
      background: var(--ui-primary);
      color: #fff;
      font-size: 0.75rem;
      font-weight: 700;
    }

    .brand__name {
      font-weight: 700;
      letter-spacing: -0.015em;
    }

    .sidebar__nav {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }

    .nav-link {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-height: 2.75rem;
      padding: 0 0.75rem;
      border-radius: var(--ui-radius-sm);
      color: var(--ui-text-2);
      font-size: 0.9375rem;
      font-weight: 500;
      text-decoration: none;
      transition: background-color 0.15s, color 0.15s;
    }

    .nav-link:hover {
      background: var(--ui-surface-2);
    }

    .nav-link[aria-current='page'] {
      background: var(--ui-primary-soft);
      color: var(--ui-primary-ink);
      font-weight: 650;
    }

    .sidebar__user {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.25rem;
      margin-top: auto;
      padding: 0.75rem 0 0;
      border-top: 1px solid var(--ui-border);
    }

    .sidebar__settings {
      width: 100%;
      margin-bottom: 0.5rem;
    }

    .sidebar__email {
      padding: 0 0.75rem;
      font-size: 0.8125rem;
      color: var(--ui-text-3);
      overflow-wrap: anywhere;
    }

    .topbar__title {
      font-size: 1.5rem;
    }

    .topbar__add {
      display: inline-flex;
    }

    .avatar,
    .tabbar {
      display: none;
    }

    main {
      padding-top: 0.5rem;
      padding-bottom: 3rem;
    }
  }
</style>
