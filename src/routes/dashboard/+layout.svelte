<script lang="ts">
  import '../../global.css';
  import Icon from '@iconify/svelte';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { getCurrentUser, logout } from '$lib/supabase/auth';
  import { dashboardView, type DashboardView } from '$lib/stores/dashboard';

  let showDropdown = false;
  let username: any = {};
  let currentUser: any = null;

  onMount(async () => {
    const { user } = await getCurrentUser();

    if (!user) {
      goto('/login');
      return;
    }

    currentUser = user;
    username = user.email;
  });

  function handleLogout() {
    logout();
    goto('/login');
  }

  function toggleDropdown() {
    showDropdown = !showDropdown;
  }

  function closeDropdown() {
    showDropdown = false;
  }

  function setView(view: DashboardView) {
    dashboardView.set(view);
  }
</script>

<div class="app-shell">
  <aside class="sidebar" aria-label="Navigasi desktop">
    <div class="sidebar-brand">
      <span class="brand-mark">AT</span>
      <div>
        <p class="brand-kicker">Portfolio</p>
        <h1 class="brand-title">Asset Tracker</h1>
      </div>
    </div>

    <nav class="sidebar-nav">
      <button
        type="button"
        class="nav-item"
        class:nav-item--active={$dashboardView === 'data'}
        on:click={() => setView('data')}
      >
        <Icon icon="mdi:database-outline" width="18" height="18" />
        Data Aset
      </button>
      <button
        type="button"
        class="nav-item"
        class:nav-item--active={$dashboardView === 'statistics'}
        on:click={() => setView('statistics')}
      >
        <Icon icon="mdi:chart-areaspline" width="18" height="18" />
        Statistik
      </button>
      <button
        type="button"
        class="nav-item"
        class:nav-item--active={$dashboardView === 'compounding'}
        on:click={() => setView('compounding')}
      >
        <Icon icon="mdi:chart-bell-curve-cumulative" width="18" height="18" />
        Compounding
      </button>
      <button
        type="button"
        class="nav-item"
        class:nav-item--active={$dashboardView === 'rebalancing'}
        on:click={() => setView('rebalancing')}
      >
        <Icon icon="mdi:chart-donut" width="18" height="18" />
        Rebalancing
      </button>
    </nav>

    <div class="sidebar-user">
      <div class="user-chip">
        <Icon icon="mdi:account-circle" width="28" height="28" />
        <span class="user-email">{username || 'Memuat...'}</span>
      </div>
      <button type="button" class="logout-btn" on:click={handleLogout}>
        <Icon icon="mdi:logout" width="18" height="18" />
        Keluar
      </button>
    </div>
  </aside>

  <div class="app-content">
    <header class="mobile-header">
      <span class="header-title">Asset Tracker</span>
      <div class="user-menu-container">
        <button class="user-avatar-btn" on:click={toggleDropdown} aria-label="User menu">
          <Icon icon="mdi:account-circle" width="32" height="32" />
        </button>
        {#if showDropdown}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="dropdown-backdrop" on:click={closeDropdown} role="button" tabindex="0"></div>
          <div class="user-dropdown">
            <div class="user-info">
              <div class="user-name">{username}</div>
            </div>
            <div class="dropdown-divider"></div>
            <ul class="dropdown-list">
              <li>
                <button class="dropdown-item logout" on:click={handleLogout}>
                  <Icon icon="mdi:logout" width="20" /> <span>Sign out</span>
                </button>
              </li>
            </ul>
          </div>
        {/if}
      </div>
    </header>

    <main>
      <slot {currentUser} />
    </main>

    <footer class="mobile-footer">
      &copy; {new Date().getFullYear()} Asset Tracker
    </footer>
  </div>
</div>

<style>
  *, *::before, *::after {
    box-sizing: border-box;
  }

  .app-shell {
    min-height: 100vh;
    display: flex;
    background: #f5f7fb;
    font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
  }

  .sidebar {
    display: none;
  }

  .app-content {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  main {
    flex: 1;
    width: 100%;
    max-width: 430px;
    margin: 0 auto;
    padding: 1rem 1rem 6rem;
  }

  .mobile-header {
    background: #fff;
    color: #0f172a;
    padding: 0.9rem 1rem;
    font-size: 1.05rem;
    font-weight: 700;
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    max-width: 430px;
    margin: 0 auto;
    border-bottom: 1px solid #e8eef6;
    position: relative;
  }

  .mobile-footer {
    display: none;
  }

  .header-title {
    flex: 1;
    text-align: center;
  }

  .user-menu-container {
    position: relative;
    display: flex;
    align-items: center;
    z-index: 20;
  }

  .user-avatar-btn {
    background: none;
    border: none;
    cursor: pointer;
    padding: 0;
    color: #334155;
    display: flex;
    align-items: center;
  }

  .dropdown-backdrop {
    position: fixed;
    inset: 0;
    z-index: 10;
    background: transparent;
  }

  .user-dropdown {
    position: absolute;
    right: 0;
    top: 42px;
    min-width: 220px;
    background: #fff;
    color: #222;
    border-radius: 12px;
    box-shadow: 0 8px 28px rgba(15, 23, 42, 0.12);
    z-index: 30;
    padding: 0.4rem 0;
    border: 1px solid #e8eef6;
  }

  .user-info {
    padding: 0.7rem 1.2rem 0.5rem;
  }

  .user-name {
    font-weight: 600;
    font-size: 0.92rem;
    overflow-wrap: anywhere;
  }

  .dropdown-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .dropdown-item {
    display: flex;
    align-items: center;
    gap: 0.7em;
    width: 100%;
    padding: 0.7em 1.2em;
    background: none;
    border: none;
    color: #222;
    font-size: 0.95rem;
    cursor: pointer;
  }

  .dropdown-item span {
    flex: 1;
    text-align: left;
  }

  .dropdown-item.logout {
    color: #d32f2f;
    font-weight: 500;
  }

  .dropdown-divider {
    height: 1px;
    background: #f0f0f0;
    margin: 0.2em 0;
  }

  @media (min-width: 900px) {
    .app-shell {
      display: grid;
      grid-template-columns: 260px 1fr;
      background: #f3f6fb;
    }

    .sidebar {
      display: flex;
      flex-direction: column;
      gap: 1.35rem;
      background: #fff;
      border-right: 1px solid #e6edf6;
      padding: 1.6rem 1.1rem;
      position: sticky;
      top: 0;
      height: 100vh;
    }

    .app-content {
      overflow: auto;
    }

    .sidebar-brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0 0.4rem;
    }

    .brand-mark {
      width: 2.2rem;
      height: 2.2rem;
      border-radius: 0.7rem;
      background: #2563eb;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.78rem;
      font-weight: 700;
    }

    .brand-kicker {
      margin: 0;
      font-size: 0.68rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #94a3b8;
      font-weight: 600;
    }

    .brand-title {
      margin: 0.1rem 0 0;
      font-size: 1rem;
      font-weight: 700;
    }

    .sidebar-nav {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .nav-item {
      width: 100%;
      border: none;
      background: transparent;
      color: #475569;
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.72rem 0.85rem;
      border-radius: 0.85rem;
      cursor: pointer;
      font-size: 0.9rem;
      font-weight: 600;
      text-align: left;
      transition: background 0.15s, color 0.15s;
    }

    .nav-item--active {
      background: #eff6ff;
      color: #1d4ed8;
    }

    .nav-item:hover {
      background: #f8fafc;
    }

    .sidebar-user {
      margin-top: auto;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      padding-top: 1rem;
      border-top: 1px solid #e8eef6;
    }

    .user-chip {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: #334155;
      font-size: 0.8rem;
      padding: 0 0.3rem;
    }

    .user-email {
      overflow-wrap: anywhere;
      line-height: 1.35;
    }

    .logout-btn {
      border: 1px solid #fee2e2;
      background: #fff;
      color: #dc2626;
      border-radius: 0.75rem;
      padding: 0.6rem 0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.4rem;
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 600;
    }

    .mobile-header,
    .mobile-footer {
      display: none;
    }

    main {
      max-width: 1240px;
      width: 100%;
      margin: 0 auto;
      padding: 2rem 2.4rem 3rem;
    }
  }
</style>
