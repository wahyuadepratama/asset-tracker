<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';

  import { getCurrentUser, getAccessToken, updateUserMetadata } from '$lib/supabase/auth';
  import { getAssetCategories, addAssetCategory, deleteAssetCategory, updateAssetCategory } from '$lib/model/asset_categories';
  import { getAssets, addAsset, deleteAsset } from '$lib/model/assets';
  import { getAssetHistory, addAssetHistory, deleteAssetHistory } from '$lib/model/asset_history';
  import { SETTINGS_VIEW, dashboardCommands, dashboardHref, dashboardTitle, parseDashboardView } from '$lib/stores/dashboard';
  import { showToast } from '$lib/stores/toast';
  import { applyCurrentSnapshots, currentYearMonth, toYearMonthKey } from '$lib/utils/asset-carry-forward';
  import { convertHistory, missingRates, parseExchangeRates, type ExchangeRates } from '$lib/utils/exchange-rates';
  import { formatMoney, formatPeriod } from '$lib/utils/format';
  import { loadRebalancingGroups, saveRebalancingGroups, type RebalancingGroup } from '$lib/utils/rebalancing';

  import Modal from '$lib/components/Modal.svelte';
  import ConfirmDialog, { type ConfirmRequest } from '$lib/components/ui/ConfirmDialog.svelte';
  import AssetForm from '$lib/components/dashboard/AssetForm.svelte';
  import AssetsView, { createAssetsViewState } from '$lib/components/dashboard/AssetsView.svelte';
  import CategoryForm from '$lib/components/dashboard/CategoryForm.svelte';
  import CompoundingView, { createCompoundingViewState } from '$lib/components/dashboard/CompoundingView.svelte';
  import NetWorthCard from '$lib/components/dashboard/NetWorthCard.svelte';
  import RebalancingView from '$lib/components/dashboard/RebalancingView.svelte';
  import RecordForm, { type RecordInput } from '$lib/components/dashboard/RecordForm.svelte';
  import SettingsView from '$lib/components/dashboard/SettingsView.svelte';
  import StatisticsView, { createStatisticsViewState } from '$lib/components/dashboard/StatisticsView.svelte';

  const DEFAULT_CATEGORIES = [
    {
      name: 'Asset Liquid',
      description: 'Aset yang mudah dicairkan menjadi uang tunai tanpa kehilangan nilai signifikan. Contohnya: uang di rekening, emas, reksa dana, cryptocurrency, dan piutang',
      isLiability: false
    },
    {
      name: 'Asset Non Liquid',
      description: 'Aset yang membutuhkan waktu atau proses lebih lama untuk dicairkan menjadi uang tunai, biasanya memiliki nilai tetap atau mengalami penyusutan. Contohnya: mobil, rumah, laptop, dan properti lainnya',
      isLiability: false
    },
    {
      name: 'Hutang',
      description: 'Kewajiban finansial yang harus dibayarkan di masa depan. Termasuk utang pribadi, cicilan kendaraan, pinjaman online, atau pinjaman dari teman/kerabat',
      isLiability: true
    }
  ];

  let status: 'loading' | 'ready' | 'error' = 'loading';

  let assetCategories: any[] = [];
  let assetRows: any[] = [];
  let assetHistory: any[] = [];
  let exchangeRates: ExchangeRates = {};
  let ratesUpdatedAt = '';

  let deletingCategoryId = '';
  let deletingAssetId = '';
  let deletingHistoryId = '';

  // State tiap view disimpan di sini supaya tidak hilang saat pindah view.
  let assetsView = createAssetsViewState();
  let statisticsView = createStatisticsViewState();
  let compoundingView = createCompoundingViewState();

  let rebalancingUserId = '';
  let rebalancingReady = false;
  let rebalancingGroups: RebalancingGroup[] = [];
  $: if (rebalancingReady) saveRebalancingGroups(rebalancingGroups, rebalancingUserId);

  let categoryModalOpen = false;
  let editingCategory: any = null;
  let assetModalOpen = false;
  let assetModalCategoryId = '';
  let recordModalOpen = false;
  let recordQueue: string[] = [];
  let recordIndex = 0;
  let recordAssetId = '';
  let confirmRequest: ConfirmRequest | null = null;

  $: activeView = parseDashboardView($page.url.searchParams.get('view'));
  $: viewTitle = dashboardTitle(activeView);

  $: assets = withUpdateStatus(applyCurrentSnapshots(assetRows, assetHistory));
  $: historiesByAssetId = groupHistories(assetHistory);

  // Versi rupiah untuk semua perhitungan gabungan; `assets` tetap dalam mata uang asli untuk tampilan & form.
  $: historyIdr = convertHistory(assetHistory, assetRows, exchangeRates);
  $: assetsIdr = applyCurrentSnapshots(assetRows, historyIdr);
  $: currenciesWithoutRate = missingRates(assetRows, exchangeRates);
  $: totals = sumTotals(assetsIdr, assetCategories);
  $: previousNetWorth = computePreviousNetWorth(assetRows, historyIdr, assetCategories);

  /** Aset yang nilai terakhirnya 0 (sudah habis/terjual) tidak perlu diingatkan lagi. */
  function withUpdateStatus(rows: any[]) {
    return rows.map((asset) => ({
      ...asset,
      needs_update: asset.is_stale && !(asset.last_update_year && !asset.total_value)
    }));
  }

  function groupHistories(rows: any[]) {
    const map: Record<string, any[]> = {};
    for (const row of rows) (map[String(row.asset_id)] ??= []).push(row);
    for (const id of Object.keys(map)) {
      map[id].sort((a, b) => toYearMonthKey(b.year, b.month) - toYearMonthKey(a.year, a.month));
    }
    return map;
  }

  function sumTotals(rows: any[], categories: any[]) {
    const liabilityIds = new Set(categories.filter((category) => category.is_liability).map((category) => category.id));
    let totalAssets = 0;
    let totalLiabilities = 0;
    for (const asset of rows) {
      const value = Number(asset.total_value) || 0;
      if (liabilityIds.has(asset.category_id)) totalLiabilities += value;
      else totalAssets += value;
    }
    return { totalAssets, totalLiabilities, netWorth: totalAssets - totalLiabilities };
  }

  function computePreviousNetWorth(rows: any[], history: any[], categories: any[]) {
    const now = currentYearMonth();
    if (!history.some((row) => toYearMonthKey(row.year, row.month) < now.key)) return null;
    const year = now.month === 1 ? now.year - 1 : now.year;
    const month = now.month === 1 ? 12 : now.month - 1;
    return sumTotals(applyCurrentSnapshots(rows, history, year, month), categories).netWorth;
  }

  function assertOk(res: { status: number }, message: string) {
    if (Math.floor(res.status / 100) !== 2) throw new Error(message);
  }

  /** Sesi aktif, atau null setelah mengarahkan ke halaman login. */
  async function authorize(): Promise<{ userId: string; token: string; metadata: Record<string, any> } | null> {
    const { user } = await getCurrentUser();
    if (!user) {
      goto('/login');
      return null;
    }
    const { access_token } = await getAccessToken(user.id);
    if (!access_token) throw new Error('Failed to get access token');
    return { userId: user.id, token: access_token, metadata: user.user_metadata ?? {} };
  }

  async function loadData() {
    status = 'loading';
    try {
      const session = await authorize();
      if (!session) return;
      const { token, userId, metadata } = session;

      const [categoriesRes, assetsRes, historyRes] = await Promise.all([
        getAssetCategories(token),
        getAssets(token),
        getAssetHistory(token)
      ]);
      assertOk(categoriesRes, 'Failed to fetch categories');
      assertOk(assetsRes, 'Failed to fetch assets');
      assertOk(historyRes, 'Failed to fetch asset history');

      let categories = categoriesRes.data ?? [];
      if (categories.length === 0) {
        categories = [];
        for (const item of DEFAULT_CATEGORIES) {
          const res = await addAssetCategory(token, item.name, item.description, item.isLiability, userId);
          assertOk(res, 'Failed to add default category');
          categories.push(res.data[0]);
        }
      }

      assetCategories = categories;
      assetRows = assetsRes.data ?? [];
      assetHistory = historyRes.data ?? [];

      exchangeRates = parseExchangeRates(metadata.exchange_rates);
      ratesUpdatedAt = String(metadata.exchange_rates_updated_at ?? '');

      rebalancingUserId = userId;
      rebalancingGroups = loadRebalancingGroups(userId);
      rebalancingReady = true;

      status = 'ready';
      dashboardCommands.set({
        addCategory: () => openCategoryModal(),
        addAsset: () => openAssetModal(),
        recordValue: () => openRecordModal([])
      });
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      status = 'error';
    }
  }

  onMount(loadData);
  onDestroy(() => dashboardCommands.set(null));

  function askConfirm(title: string, message: string, confirmLabel: string): Promise<boolean> {
    return new Promise((resolve) => {
      confirmRequest = { title, message, confirmLabel, resolve };
    });
  }

  function openCategoryModal(category: any = null) {
    editingCategory = category;
    categoryModalOpen = true;
  }

  function openAssetModal(categoryId?: string) {
    const selected = assetsView.categoryId === 'all' ? '' : assetsView.categoryId;
    assetModalCategoryId = categoryId ?? selected;
    assetModalOpen = true;
  }

  function openRecordModal(assetIds: string[]) {
    recordQueue = assetIds;
    recordIndex = 0;
    recordAssetId = assetIds[0] ?? '';
    recordModalOpen = true;
  }

  function nextRecord() {
    if (recordIndex >= recordQueue.length - 1) {
      recordModalOpen = false;
      return;
    }
    recordIndex += 1;
    recordAssetId = recordQueue[recordIndex];
  }

  // Handler simpan mengembalikan pesan error untuk ditampilkan di form, atau null jika berhasil.

  async function saveExchangeRates(rates: ExchangeRates): Promise<string | null> {
    try {
      const updatedAt = new Date().toISOString();
      const { error } = await updateUserMetadata({ exchange_rates: rates, exchange_rates_updated_at: updatedAt });
      if (error) throw error;
      exchangeRates = rates;
      ratesUpdatedAt = updatedAt;
      showToast('Kurs tersimpan');
      return null;
    } catch (err) {
      console.error('Failed to save exchange rates:', err);
      return 'Kurs gagal disimpan. Periksa koneksi lalu coba lagi.';
    }
  }

  async function saveCategory(input: { name: string; description: string; isLiability: boolean }): Promise<string | null> {
    try {
      const session = await authorize();
      if (!session) return null;

      if (editingCategory) {
        const res = await updateAssetCategory(session.token, editingCategory.id, input.name, input.description);
        assertOk(res, 'Failed to update category');
        const updated = res.data[0];
        assetCategories = assetCategories.map((category) => (category.id === updated.id ? updated : category));
        showToast('Kategori diperbarui');
      } else {
        const res = await addAssetCategory(session.token, input.name, input.description, input.isLiability, session.userId);
        assertOk(res, 'Failed to add category');
        assetCategories = [...assetCategories, res.data[0]];
        assetsView.categoryId = res.data[0].id;
        showToast(`Kategori ${input.name} ditambahkan`);
      }
      categoryModalOpen = false;
      return null;
    } catch (err) {
      console.error('Failed to save category:', err);
      return 'Kategori gagal disimpan. Periksa koneksi lalu coba lagi.';
    }
  }

  async function removeCategory(category: any) {
    if (deletingCategoryId) return;
    if (!(await askConfirm(`Hapus kategori ${category.name}?`, 'Kategori yang dihapus tidak bisa dikembalikan.', 'Hapus kategori'))) return;

    deletingCategoryId = String(category.id);
    try {
      const session = await authorize();
      if (!session) return;
      await deleteAssetCategory(session.token, category.id);
      assetCategories = assetCategories.filter((item) => item.id !== category.id);
      showToast('Kategori dihapus');
    } catch (err: any) {
      console.error('Failed to delete category:', err);
      const inUse = (err?.response?.status ?? err?.status) === 409;
      showToast(inUse ? 'Kategori masih dipakai oleh aset.' : 'Kategori gagal dihapus. Coba lagi.', 'error');
    } finally {
      deletingCategoryId = '';
    }
  }

  async function saveAsset(input: {
    name: string;
    description: string;
    categoryId: string;
    currency: string;
    depreciationRate: number;
  }): Promise<string | null> {
    try {
      const session = await authorize();
      if (!session) return null;
      const res = await addAsset(
        session.token,
        input.name,
        input.description,
        input.categoryId,
        input.currency,
        input.depreciationRate,
        session.userId
      );
      assertOk(res, 'Failed to add asset');
      const created = res.data[0];
      assetRows = [...assetRows, created];
      assetModalOpen = false;
      showToast(`${input.name} ditambahkan`);
      openRecordModal([String(created.id)]);
      return null;
    } catch (err) {
      console.error('Failed to add asset:', err);
      return 'Aset gagal disimpan. Periksa koneksi lalu coba lagi.';
    }
  }

  async function removeAsset(asset: any) {
    if (deletingAssetId) return;
    if (!(await askConfirm(`Hapus ${asset.name}?`, 'Aset yang dihapus tidak bisa dikembalikan.', 'Hapus aset'))) return;

    deletingAssetId = String(asset.id);
    try {
      const session = await authorize();
      if (!session) return;
      assertOk(await deleteAsset(session.token, asset.id), 'Failed to delete asset');
      assetRows = assetRows.filter((item) => item.id !== asset.id);
      showToast(`${asset.name} dihapus`);
    } catch (err) {
      console.error('Failed to delete asset:', err);
      showToast('Aset gagal dihapus. Coba lagi.', 'error');
    } finally {
      deletingAssetId = '';
    }
  }

  async function saveRecord(input: RecordInput): Promise<string | null> {
    let token = '';
    try {
      const session = await authorize();
      if (!session) return null;
      token = session.token;
      const res = await addAssetHistory(
        token,
        input.assetId,
        String(input.month),
        String(input.year),
        input.quantity,
        input.amount,
        input.note
      );
      assertOk(res, 'Failed to add asset history');
      const created = res.data?.[0];
      if (!created) throw new Error('Server tidak mengembalikan data riwayat baru');
      assetHistory = [...assetHistory, created];
    } catch (err) {
      console.error('Failed to add asset history:', err);
      return 'Nilai gagal disimpan. Periksa koneksi lalu coba lagi.';
    }

    // Catatan lama baru dihapus setelah penggantinya tersimpan, supaya data tidak pernah kosong.
    try {
      for (const id of input.replaceIds) {
        assertOk(await deleteAssetHistory(token, id), 'Failed to delete replaced history');
        assetHistory = assetHistory.filter((row) => String(row.id) !== id);
      }
      const asset = assetRows.find((item) => String(item.id) === input.assetId);
      showToast(`${asset?.name ?? 'Aset'}: ${formatMoney(input.amount, asset?.currency)} tersimpan`);
    } catch (err) {
      console.error('Failed to delete replaced history:', err);
      showToast('Nilai baru tersimpan, tapi catatan lama gagal dihapus. Hapus manual lewat Riwayat.', 'error');
    }
    nextRecord();
    return null;
  }

  async function removeHistory(history: any) {
    if (deletingHistoryId) return;
    const asset = assetRows.find((item) => String(item.id) === String(history.asset_id));
    const period = formatPeriod(history.year, history.month);
    if (
      !(await askConfirm(
        `Hapus catatan ${period}?`,
        `${asset?.name ?? 'Aset'} senilai ${formatMoney(history.value_in_currency, asset?.currency)}. Catatan yang dihapus tidak bisa dikembalikan.`,
        'Hapus catatan'
      ))
    )
      return;

    const historyId = String(history.id);
    deletingHistoryId = historyId;
    try {
      const session = await authorize();
      if (!session) return;
      assertOk(await deleteAssetHistory(session.token, historyId), 'Failed to delete asset history');
      assetHistory = assetHistory.filter((row) => String(row.id) !== historyId);
      showToast(`Catatan ${period} dihapus`);
    } catch (err) {
      console.error('Failed to delete asset history:', err);
      showToast('Catatan gagal dihapus. Coba lagi.', 'error');
    } finally {
      deletingHistoryId = '';
    }
  }
</script>

<svelte:head>
  <title>{viewTitle} - Asset Tracker</title>
</svelte:head>

{#if status === 'loading'}
  <div class="view" role="status" aria-label="Memuat data">
    <div class="skeleton skeleton--hero"></div>
    <div class="skeleton skeleton--bar"></div>
    <div class="skeleton skeleton--list"></div>
  </div>
{:else if status === 'error'}
  <section class="ui-card ui-empty" role="alert">
    <h2 class="ui-empty__title">Data gagal dimuat</h2>
    <p class="ui-empty__text">Periksa koneksi internet Anda, lalu coba lagi. Data yang sudah tersimpan tetap aman.</p>
    <button type="button" class="ui-btn ui-btn--primary" on:click={loadData}>Coba lagi</button>
  </section>
{:else}
  <div class="view">
    {#if currenciesWithoutRate.length > 0 && activeView !== 'settings'}
      <p class="ui-notice ui-notice--warn">
        Kurs {currenciesWithoutRate.join(', ')} belum diisi, jadi asetnya belum masuk hitungan total.
        <a class="rate-link" href={dashboardHref(SETTINGS_VIEW.id)}>Isi kurs</a>
      </p>
    {/if}

    {#if activeView === 'data' || activeView === 'statistics'}
      <NetWorthCard {...totals} {previousNetWorth} />
    {/if}

    {#if activeView === 'data'}
      <AssetsView
        categories={assetCategories}
        {assets}
        {historiesByAssetId}
        rates={exchangeRates}
        bind:state={assetsView}
        {deletingCategoryId}
        {deletingAssetId}
        {deletingHistoryId}
        onRecord={openRecordModal}
        onAddAsset={openAssetModal}
        onAddCategory={() => openCategoryModal()}
        onEditCategory={openCategoryModal}
        onDeleteCategory={removeCategory}
        onDeleteAsset={removeAsset}
        onDeleteHistory={removeHistory}
      />
    {:else if activeView === 'statistics'}
      <StatisticsView categories={assetCategories} assets={assetsIdr} assetHistory={historyIdr} bind:state={statisticsView} />
    {:else if activeView === 'compounding'}
      <CompoundingView
        categories={assetCategories}
        assets={assetsIdr}
        assetHistory={historyIdr}
        totalAssets={totals.totalAssets}
        netWorth={totals.netWorth}
        bind:state={compoundingView}
      />
    {:else if activeView === 'settings'}
      <SettingsView assets={assetRows} rates={exchangeRates} updatedAt={ratesUpdatedAt} onSave={saveExchangeRates} />
    {:else}
      <RebalancingView categories={assetCategories} assets={assetsIdr} bind:groups={rebalancingGroups} confirmDelete={askConfirm} />
    {/if}
  </div>
{/if}

<Modal
  show={categoryModalOpen}
  title={editingCategory ? 'Ubah kategori' : 'Tambah kategori'}
  onClose={() => (categoryModalOpen = false)}
>
  <CategoryForm category={editingCategory} onSave={saveCategory} onClose={() => (categoryModalOpen = false)} />
</Modal>

<Modal show={assetModalOpen} title="Tambah aset" onClose={() => (assetModalOpen = false)}>
  <AssetForm
    categories={assetCategories}
    initialCategoryId={assetModalCategoryId}
    onSave={saveAsset}
    onClose={() => (assetModalOpen = false)}
  />
</Modal>

<Modal
  show={recordModalOpen}
  title="Catat nilai aset"
  subtitle={recordQueue.length > 1 ? `Aset ${recordIndex + 1} dari ${recordQueue.length} yang belum diupdate` : ''}
  onClose={() => (recordModalOpen = false)}
>
  <RecordForm
    categories={assetCategories}
    {assets}
    {historiesByAssetId}
    bind:assetId={recordAssetId}
    remaining={Math.max(0, recordQueue.length - 1 - recordIndex)}
    onSave={saveRecord}
    onSkip={nextRecord}
  />
</Modal>

<ConfirmDialog bind:request={confirmRequest} />

<style>
  .view {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
  }

  .rate-link {
    font-weight: 600;
    color: inherit;
  }

  .skeleton {
    border-radius: var(--ui-radius);
    background: #e9ecf1;
    animation: pulse 1.4s ease-in-out infinite;
  }

  .skeleton--hero {
    height: 9.5rem;
  }

  .skeleton--bar {
    height: 3.25rem;
  }

  .skeleton--list {
    height: 22rem;
  }

  @keyframes pulse {
    50% {
      opacity: 0.55;
    }
  }

  @media (min-width: 720px) {
    .skeleton--hero {
      height: 7rem;
    }
  }

  @media (min-width: 1024px) {
    .view {
      gap: 1.25rem;
    }
  }
</style>
