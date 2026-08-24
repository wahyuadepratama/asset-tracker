<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Icon from '@iconify/svelte';

  import { getCurrentUser, getAccessToken } from '$lib/supabase/auth';
  import { getAssetCategories, addAssetCategory, deleteAssetCategory, updateAssetCategory } from '$lib/model/asset_categories';
  import { getAssets, addAsset, deleteAsset } from '$lib/model/assets';
  import { getAssetHistory, addAssetHistory, deleteAssetHistory } from '$lib/model/asset_history';
  import { dashboardView, dashboardCommands, type DashboardView } from '$lib/stores/dashboard';
  import { applyCurrentSnapshots, buildCarryForwardChartData } from '$lib/utils/asset-carry-forward';
  import {
    estimateCompoundingFromCategory,
    type CompoundingHistoryEstimate
  } from '$lib/utils/compounding-estimate';
  import {
    REBALANCING_PALETTE,
    categoryValueFromAssets,
    computeRebalancing,
    createRebalancingExtra,
    createRebalancingGroup,
    loadRebalancingGroups,
    saveRebalancingGroups,
    type RebalancingGroup
  } from '$lib/utils/rebalancing';

  import Modal from '$lib/components/Modal.svelte';
  import AssetGrowthChart from '$lib/components/AssetGrowthChart.svelte';
  import AssetValueChart from '$lib/components/AssetValueChart.svelte';
  import AssetAllocationPie from '$lib/components/AssetAllocationPie.svelte';
  import AssetAllocationDoughnutExLiability from '$lib/components/AssetAllocationDoughnutExLiability.svelte';
  import AssetAllocationPieLiabilityvsNon from '$lib/components/AssetAllocationPieLiabilityvsNon.svelte';
  import AssetCustomDonut from '$lib/components/AssetCustomDonut.svelte';
  import CompoundingGrowthChart from '$lib/components/CompoundingGrowthChart.svelte';
  import RebalancingDonut from '$lib/components/RebalancingDonut.svelte';

  let loading = true;
  let deletingCategoryId = '';
  let deletingAssetId = '';
  let deletingHistoryId = '';

  let assetCategories: any[] = [];
  let assets: any[] = [];
  let assetHistory: any[] = [];
  let dataChart: any[] = [];
  let selectedChartCategoryId: string = 'all';
  let startYear: string = '';
  let endYear: string = '';
  /** mom = month-to-month, yoy = year-over-year (snapshot akhir tahun) */
  let chartGroupBy: 'mom' | 'yoy' = 'mom';
  let currentYear: number = new Date().getFullYear();

  let showAddCategoryModal = false;
  let showAddAssetModal = false;
  let showAddAssetHistoryModal = false;

  let categoryName = '';
  let categoryDescription = '';
  let isLiability = false;

  let showUpdateCategoryModal = false;
  let selectedCategory: any = null;

  let assetName = '';
  let assetDescription = '';
  let assetCategoryId = '';
  let assetCurrency = '';
  let depreciationRate = '';

  let selectedAsset: any = null;
  let displayValueCurrency = '';
  let zeroValueAsset = 'show';

  type ActiveView = DashboardView;
  type CompoundingPoint = {
    month: number;
    balance: number;
    contribution: number;
    interest: number;
  };
  type CompoundingSourceOption = {
    id: string;
    label: string;
    value: number;
  };
  let showAppMenu = false;
  let expandedHistory: Record<string, boolean> = {};
  const HISTORY_VISIBLE_MONTHS = 12;

  let compoundingInitialAmount = 10_000_000;
  let compoundingMonthlyContribution = 1_000_000;
  let compoundingAnnualRate = 12;
  let compoundingYears = 10;
  let compoundingPerYear = 12;
  let compoundingGrowthPoints: CompoundingPoint[] = [];
  let compoundingFinalBalance = 0;
  let compoundingTotalContribution = 0;
  let compoundingTotalInterest = 0;
  let compoundingAssetSourceCategoryId = 'all';
  let compoundingAssetSourceId = '';
  let compoundingSourceOptions: CompoundingSourceOption[] = [];
  let compoundingHistoryEstimate: CompoundingHistoryEstimate | null = null;
  let compoundingHistoryEstimateError = '';
  let compoundingEstimateCategoryId = '';

  let rebalancingUserId = '';
  let rebalancingReady = false;
  let rebalancingGroups: RebalancingGroup[] = [];
  $: rebalancingResult = computeRebalancing(rebalancingGroups, assets, assetCategories);
  $: rebalancingComputed = rebalancingResult.computed;
  $: rebalancingSlices = rebalancingResult.slices;
  $: rebalancingTotal = rebalancingResult.total;
  $: rebalancingOverlapIds = rebalancingResult.overlapCategoryIds;
  $: rebalancingOverlapNames = rebalancingOverlapIds
    .map((id) => assetCategories.find((category) => String(category.id) === id)?.name || id)
    .filter(Boolean);
  $: if (rebalancingReady) {
    saveRebalancingGroups(rebalancingGroups, rebalancingUserId);
  }

  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  $: activeView = $dashboardView;

  function setActiveView(view: ActiveView) {
    dashboardView.set(view);
    showAppMenu = false;
  }

  function getViewEyebrow(view: ActiveView) {
    if (view === 'statistics') return 'Ringkasan';
    if (view === 'compounding') return 'Simulasi';
    if (view === 'rebalancing') return 'Alokasi';
    return 'Portfolio';
  }

  function getViewTitle(view: ActiveView) {
    if (view === 'statistics') return 'Statistik';
    if (view === 'compounding') return 'Compounding Calculator';
    if (view === 'rebalancing') return 'Rebalancing Aset';
    return 'Data Aset';
  }

  function toggleAppMenu() {
    showAppMenu = !showAppMenu;
  }

  function closeAppMenu() {
    showAppMenu = false;
  }

  function getCategoryById(categoryId: string) {
    return assetCategories.find((category) => category.id === categoryId);
  }

  function getAssetsByCategory(categoryId: string) {
    return assets.filter((asset) => asset.category_id === categoryId);
  }

  function formatIdr(value: number) {
    return `IDR ${Math.round(value).toLocaleString('id-ID')}`;
  }

  function formatPercent(value: number) {
    return `${value.toFixed(2)}%`;
  }

  function persistRebalancing(next: RebalancingGroup[]) {
    rebalancingGroups = next;
  }

  function addRebalancingGroup() {
    persistRebalancing([...rebalancingGroups, createRebalancingGroup(rebalancingGroups.length)]);
  }

  function removeRebalancingGroup(groupId: string) {
    persistRebalancing(rebalancingGroups.filter((group) => group.id !== groupId));
  }

  function updateRebalancingLabel(groupId: string, label: string) {
    persistRebalancing(
      rebalancingGroups.map((group) => (group.id === groupId ? { ...group, label } : group))
    );
  }

  function updateRebalancingColor(groupId: string, color: string) {
    persistRebalancing(
      rebalancingGroups.map((group) => (group.id === groupId ? { ...group, color } : group))
    );
  }

  function toggleRebalancingCategory(groupId: string, categoryId: string) {
    const id = String(categoryId);
    persistRebalancing(
      rebalancingGroups.map((group) => {
        if (group.id !== groupId) return group;
        const selected = group.categoryIds.includes(id);
        return {
          ...group,
          categoryIds: selected
            ? group.categoryIds.filter((item) => item !== id)
            : [...group.categoryIds, id]
        };
      })
    );
  }

  function addRebalancingExtra(groupId: string) {
    persistRebalancing(
      rebalancingGroups.map((group) =>
        group.id === groupId
          ? { ...group, extras: [...group.extras, createRebalancingExtra()] }
          : group
      )
    );
  }

  function updateRebalancingExtra(
    groupId: string,
    extraId: string,
    patch: { name?: string; value?: number }
  ) {
    persistRebalancing(
      rebalancingGroups.map((group) => {
        if (group.id !== groupId) return group;
        return {
          ...group,
          extras: group.extras.map((extra) =>
            extra.id === extraId ? { ...extra, ...patch } : extra
          )
        };
      })
    );
  }

  function removeRebalancingExtra(groupId: string, extraId: string) {
    persistRebalancing(
      rebalancingGroups.map((group) =>
        group.id === groupId
          ? { ...group, extras: group.extras.filter((extra) => extra.id !== extraId) }
          : group
      )
    );
  }

  function getVisibleAssetsByCategory(categoryId: string) {
    return getAssetsByCategory(categoryId)
      .filter((asset) => asset.total_value > 0 || zeroValueAsset === 'show')
      .sort((a, b) => Number(b.is_stale) - Number(a.is_stale));
  }

  function getVisibleCategories() {
    if (zeroValueAsset === 'show') return assetCategories;
    return assetCategories.filter((category) => {
      const allAssets = getAssetsByCategory(category.id);
      if (allAssets.length === 0) return true;
      return getVisibleAssetsByCategory(category.id).length > 0;
    });
  }

  let selectedCategoryId: string | null = null;
  let excludedAssetIds: string[] = [];
  let customFilterOpen = false;
  let customChartGroupBy: 'asset' | 'category' = 'asset';
  let fabOpen = false;

  function getCategoryTotal(categoryId: string) {
    return getVisibleAssetsByCategory(categoryId).reduce(
      (sum, asset) => sum + (Number(asset.total_value) || 0),
      0
    );
  }

  function syncSelectedCategory() {
    const visible = getVisibleCategories();
    if (visible.length === 0) {
      selectedCategoryId = null;
      return;
    }
    if (!visible.some((category) => category.id === selectedCategoryId)) {
      selectedCategoryId = visible[0].id;
    }
  }

  $: assetCategories, assets, zeroValueAsset, syncSelectedCategory();

  $: selectedCategoryData = assetCategories.find((category) => category.id === selectedCategoryId) ?? null;

  function toggleCustomFilter() {
    customFilterOpen = !customFilterOpen;
  }

  function toggleExcludeAsset(assetId: string) {
    const id = String(assetId);
    excludedAssetIds = excludedAssetIds.includes(id)
      ? excludedAssetIds.filter((item) => item !== id)
      : [...excludedAssetIds, id];
  }

  function resetExcludedAssets() {
    excludedAssetIds = [];
  }

  function selectCategory(categoryId: string) {
    selectedCategoryId = categoryId;
  }

  function openAddCategory() {
    fabOpen = false;
    showAddCategoryModal = true;
  }

  function openAddAsset(categoryId?: string) {
    fabOpen = false;
    assetCategoryId = categoryId || selectedCategoryId || '';
    showAddAssetModal = true;
  }

  function toggleFab() {
    fabOpen = !fabOpen;
  }

  function getHistoryCutoffKey() {
    const now = new Date();
    const cutoff = new Date(now.getFullYear(), now.getMonth() - (HISTORY_VISIBLE_MONTHS - 1), 1);
    return cutoff.getFullYear() * 100 + (cutoff.getMonth() + 1);
  }

  function buildHistoriesByAssetId(historyRows: any[]) {
    const cutoff = getHistoryCutoffKey();
    const map: Record<string, { all: any[]; visible: any[] }> = {};

    for (const history of historyRows) {
      const id = String(history.asset_id);
      if (!map[id]) map[id] = { all: [], visible: [] };
      map[id].all.push(history);
    }

    for (const id of Object.keys(map)) {
      map[id].all.sort((a: any, b: any) => {
        const dateA = Number(a.year) * 100 + Number(a.month);
        const dateB = Number(b.year) * 100 + Number(b.month);
        return dateB - dateA;
      });
      map[id].visible = map[id].all.filter(
        (history) => Number(history.year) * 100 + Number(history.month) >= cutoff
      );
    }

    return map;
  }

  // Explicit deps: helper call di template tidak track assetHistory/assets (Svelte 5).
  let historiesByAssetId: Record<string, { all: any[]; visible: any[] }> = {};
  $: historiesByAssetId = buildHistoriesByAssetId(assetHistory);
  $: visibleCategories = (() => {
    void assets;
    void assetCategories;
    void zeroValueAsset;
    return getVisibleCategories();
  })();
  $: selectedCategoryAssets = (() => {
    void assets;
    void zeroValueAsset;
    if (!selectedCategoryId) return [];
    return getVisibleAssetsByCategory(selectedCategoryId);
  })();
  $: categoryTotalsById = (() => {
    void assets;
    void zeroValueAsset;
    const totals: Record<string, number> = {};
    for (const category of assetCategories) {
      totals[String(category.id)] = getCategoryTotal(category.id);
    }
    return totals;
  })();

  function formatLastUpdate(asset: any) {
    if (!asset?.last_update_year || !asset?.last_update_month) return 'Belum ada update';
    return `${monthLabels[Number(asset.last_update_month) - 1]} ${asset.last_update_year}`;
  }

  function toggleHistory(assetId: string) {
    const id = String(assetId);
    expandedHistory = {
      ...expandedHistory,
      [id]: !expandedHistory[id]
    };
  }

  function buildCompoundingSourceOptions(categoryId: string) {
    if (categoryId === 'all') {
      return [
        {
          id: 'total-assets',
          label: `Total Aset (${formatIdr(totalAssets)})`,
          value: totalAssets
        },
        {
          id: 'net-worth',
          label: `Net Worth (${formatIdr(netWorth)})`,
          value: netWorth
        }
      ];
    }

    const category = getCategoryById(categoryId);
    if (!category) return [];

    const categoryAssets = getAssetsByCategory(categoryId)
      .map((asset) => {
        const value = Number(asset?.total_value) || 0;
        return {
          id: `asset:${String(asset.id)}`,
          label: `${asset.name} (${formatIdr(value)})`,
          value
        };
      })
      .filter((item) => item.value > 0);
    if (!categoryAssets.length) return [];

    const categoryTotal = categoryAssets.reduce((sum, item) => sum + item.value, 0);
    return [
      {
        id: `category-total:${categoryId}`,
        label: `Total Kategori ${category.name} (${formatIdr(categoryTotal)})`,
        value: categoryTotal
      },
      ...categoryAssets
    ];
  }

  function applyCompoundingSource() {
    const source = compoundingSourceOptions.find((item) => item.id === compoundingAssetSourceId);
    if (!source) return;
    compoundingInitialAmount = Math.max(0, Math.round(source.value));
  }

  function applyCategoryHistoryAverage() {
    compoundingHistoryEstimateError = '';
    compoundingHistoryEstimate = null;
    compoundingEstimateCategoryId = '';

    if (compoundingAssetSourceCategoryId === 'all') {
      compoundingHistoryEstimateError = 'Pilih kategori spesifik dulu untuk hitung rata-rata.';
      return;
    }

    const estimate = estimateCompoundingFromCategory({
      categoryId: compoundingAssetSourceCategoryId,
      assets,
      history: assetHistory
    });
    if (!estimate) {
      compoundingHistoryEstimateError = 'Data riwayat kategori belum cukup untuk hitung rata-rata.';
      return;
    }

    compoundingMonthlyContribution = estimate.monthlyContribution;
    compoundingAnnualRate = estimate.annualRate;
    compoundingHistoryEstimate = estimate;
    compoundingEstimateCategoryId = compoundingAssetSourceCategoryId;
  }

  function calculateCompoundingProjection() {
    const initial = Math.max(0, Number(compoundingInitialAmount) || 0);
    const monthly = Math.max(0, Number(compoundingMonthlyContribution) || 0);
    const annualRate = Math.max(0, Number(compoundingAnnualRate) || 0);
    const years = Math.max(1, Math.min(60, Math.floor(Number(compoundingYears) || 1)));
    const compPerYear = Math.max(1, Math.floor(Number(compoundingPerYear) || 12));

    const monthlyRate = Math.pow(1 + annualRate / 100 / compPerYear, compPerYear / 12) - 1;
    const months = years * 12;

    let balance = initial;
    let contribution = initial;
    const points: CompoundingPoint[] = [{ month: 0, balance, contribution, interest: 0 }];

    for (let month = 1; month <= months; month++) {
      balance *= 1 + monthlyRate;
      balance += monthly;
      contribution += monthly;
      points.push({
        month,
        balance,
        contribution,
        interest: Math.max(0, balance - contribution)
      });
    }

    compoundingGrowthPoints = points;
    compoundingFinalBalance = balance;
    compoundingTotalContribution = contribution;
    compoundingTotalInterest = Math.max(0, balance - contribution);
  }

  $: compoundingInitialAmount, compoundingMonthlyContribution, compoundingAnnualRate, compoundingYears, compoundingPerYear, calculateCompoundingProjection();

  function refreshDerivedData() {
    calculateTotalValueAssetHistory();
    rearrangeAssetHistory();
    refreshChartData();
  }

  function refreshChartData() {
    dataChart = buildCarryForwardChartData({
      assets,
      categories: assetCategories,
      history: assetHistory,
      startYear: Number(startYear) || 0,
      endYear: Number(endYear) || 0,
      categoryId: selectedChartCategoryId || 'all'
    });
  }

  $: totalAssets = assets.reduce((sum, asset) => {
    const category = getCategoryById(asset.category_id);
    const value = Number(asset.total_value) || 0;
    return category?.is_liability ? sum : sum + value;
  }, 0);

  $: totalLiabilities = assets.reduce((sum, asset) => {
    const category = getCategoryById(asset.category_id);
    const value = Number(asset.total_value) || 0;
    return category?.is_liability ? sum + value : sum;
  }, 0);

  $: netWorth = totalAssets - totalLiabilities;
  $: compoundingSourceOptions = buildCompoundingSourceOptions(compoundingAssetSourceCategoryId);
  $: if (!compoundingSourceOptions.some((item) => item.id === compoundingAssetSourceId)) {
    compoundingAssetSourceId = compoundingSourceOptions[0]?.id || '';
  }
  $: if (
    compoundingAssetSourceCategoryId !== compoundingEstimateCategoryId &&
    (compoundingHistoryEstimate || compoundingHistoryEstimateError)
  ) {
    compoundingHistoryEstimate = null;
    compoundingHistoryEstimateError = '';
  }

  let newHistory: any = {
    year: new Date().getFullYear(),
    month: '',
    value: '',
    value_in_currency: '',
    note: '',
  };

  onMount(async () => {
    try {
      loading = true;
      const { user: currentUser } = await getCurrentUser();
      console.log(currentUser);

      try {
        if (!currentUser) {
          goto('/login');
          return;
        }

        const { access_token } = await getAccessToken(currentUser.id);
        if (!access_token) {
          throw new Error('Failed to get access token');
        }

        // Fetch categories
        const res = await getAssetCategories(access_token);
        if (res.status !== 200) {
          throw new Error('Failed to fetch categories');
        }
        const data = res.data;
        assetCategories = data;
        if (!data || data.length === 0) {
          // Tambahkan kategori: Asset Liquid
          categoryName = 'Asset Liquid';
          categoryDescription = 'Aset yang mudah dicairkan menjadi uang tunai tanpa kehilangan nilai signifikan. Contohnya: uang di rekening, emas, reksa dana, cryptocurrency, dan piutang';
          isLiability = false;
          await handleAddCategory();

          // Tambahkan kategori: Asset Non Liquid
          categoryName = 'Asset Non Liquid';
          categoryDescription = 'Aset yang membutuhkan waktu atau proses lebih lama untuk dicairkan menjadi uang tunai, biasanya memiliki nilai tetap atau mengalami penyusutan. Contohnya: mobil, rumah, laptop, dan properti lainnya';
          isLiability = false;
          await handleAddCategory();

          // Tambahkan kategori: Hutang
          categoryName = 'Hutang';
          categoryDescription = 'Kewajiban finansial yang harus dibayarkan di masa depan. Termasuk utang pribadi, cicilan kendaraan, pinjaman online, atau pinjaman dari teman/kerabat';
          isLiability = true;
          await handleAddCategory();

          categoryName = '';
          categoryDescription = '';
          isLiability = false;
        }

        // Fetch assets
        const assetsRes = await getAssets(access_token);
        if (assetsRes.status !== 200) {
          throw new Error('Failed to fetch assets');
        }
        const assetsData = assetsRes.data;
        assets = assetsData;

        // Fetch asset history
        const assetHistoryRes = await getAssetHistory(access_token);
        if (assetHistoryRes.status !== 200) {
          throw new Error('Failed to fetch asset history');
        }
        const assetHistoryData = assetHistoryRes.data;
        assetHistory = assetHistoryData;

        dashboardCommands.set({
          addCategory: () => { showAddCategoryModal = true; },
          addAsset: () => {
            assetCategoryId = selectedCategoryId || '';
            showAddAssetModal = true;
          }
        });

        rebalancingUserId = currentUser.id;
        rebalancingGroups = loadRebalancingGroups(currentUser.id);
        rebalancingReady = true;

        refreshDerivedData();

      } catch (err) {
        console.error('Failed to load data:', err);
      }

    } catch (err) {
      console.error('Failed to get current user:', err);
      goto('/login');
    }

    loading = false;
  });

  function rearrangeAssetHistory() {
    assetHistory = [...assetHistory].sort((a: any, b: any) => {
      const dateA = Number(a.year) * 100 + Number(a.month);
      const dateB = Number(b.year) * 100 + Number(b.month);
      return dateB - dateA;
    });
  }

  function calculateTotalValueAssetHistory() {
    assets = applyCurrentSnapshots(assets, assetHistory);
  }

  function handleOnTypeInputNumber() {
    const value = newHistory.value_in_currency;

    // Convert value to string before replace
    let strValue = String(value);
    // Remove non-numeric except comma and dot
    let num = strValue.replace(/[^0-9.,]/g, '');
    // Replace comma with dot for decimal, but we will ignore decimals
    num = num.replace(',', '.');
    // Parse to float, then to int (ignore decimals)
    let intVal = parseInt(Number(num).toString().split('.')[0]);
    if (isNaN(intVal)) intVal = 0;
    // Format to Indonesian Rupiah without decimals
    displayValueCurrency = intVal.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function checkDepreciationRate(asset: any) {
    let filteredHistory = assetHistory
      .filter((history: any) => history.asset_id === asset.id)
      .sort((a: any, b: any) => {
        if (a.year !== b.year) {
          return b.year - a.year;
        }
        return b.month - a.month;
      });
    let latestHistory = filteredHistory[0] !== undefined ? filteredHistory[0] : 0;

    if (latestHistory !== 0) {
      newHistory.value = latestHistory.value;
      if(selectedAsset.depreciation_rate) {
        let result = latestHistory.value_in_currency * (1 - selectedAsset.depreciation_rate / 100);
        newHistory.value_in_currency = parseInt(String(result).replace(/,/g, ''));
      } else {
        newHistory.value_in_currency = latestHistory.value_in_currency;
      }
    }

    handleOnTypeInputNumber();
  }

  function handleFilterChart() {
    refreshChartData();
  }

  async function handleAddCategory() {
    const { user } = await getCurrentUser();
    if (!user) {
      goto('/login');
      return;
    }

    if (categoryName.trim() === '') {
      alert('Category name cannot be empty');
      return;
    }

    try {
      const { access_token } = await getAccessToken(user.id);
      if (!access_token) {
        throw new Error('Failed to get access token');
      }

      console.log(categoryName, categoryDescription, isLiability, user.id);
      const res = await addAssetCategory(access_token, categoryName, categoryDescription, isLiability, user.id);
      if (Math.floor(res.status / 100) !== 2) {
        throw new Error('Failed to add category');
      }

      categoryName = '';
      categoryDescription = '';
      assetCategories = [...assetCategories, res.data[0]];
      if (res.data[0]?.id) selectedCategoryId = res.data[0].id;

    } catch (err) {
      console.error('Failed to add category:', err);
    }
  }

  async function handleDeleteCategory(categoryId: string) {
    if (deletingCategoryId) return;

    const confirmed = confirm('Are you sure you want to delete this category?');
    if (!confirmed) {
      return;
    }

    const { user } = await getCurrentUser();
    if (!user) {
      goto('/login');
      return;
    }

    deletingCategoryId = String(categoryId);
    try {
      const { access_token } = await getAccessToken(user.id);
      if (!access_token) {
        throw new Error('Failed to get access token');
      }

      try {
        await deleteAssetCategory(access_token, categoryId);
      } catch (error) {
        // Best practice: safely check error type and property
        if (error && typeof error === 'object' && 'status' in error && error.status === 409) {
          alert('Category is still in use');
          return;
        }

        console.log(error);
        throw error;
      }

      assetCategories = assetCategories.filter((category: any) => category.id !== categoryId);
    } catch (err) {
      console.error('Failed to delete category:', err);
    } finally {
      deletingCategoryId = '';
    }
  }

  async function handleUpdateCategory() {
    const { user } = await getCurrentUser();
    if (!user) {
      goto('/login');
      return;
    }

    if (selectedCategory.name.trim() === '') {
      alert('Category name cannot be empty');
      return;
    }

    try {
      const { access_token } = await getAccessToken(user.id);
      if (!access_token) {
        throw new Error('Failed to get access token');
      }

      const res = await updateAssetCategory(access_token, selectedCategory.id, selectedCategory.name, selectedCategory.description);
      if (Math.floor(res.status / 100) !== 2) {
        throw new Error('Failed to update category');
      }

      assetCategories = assetCategories.map((category: any) => category.id === selectedCategory.id ? res.data[0] : category);
    } catch (err) {
      console.error('Failed to update category:', err);
    }
  }

  async function handleAddAsset() {
    const { user } = await getCurrentUser();
    if (!user) {
      goto('/login');
      return;
    }

    if (assetName.trim() === '') {
      alert('Asset name cannot be empty');
      return;
    }

    if (assetCategoryId.trim() === '') {
      alert('Asset category cannot be empty');
      return;
    }

    if (assetCurrency.trim() === '') {
      alert('Asset currency cannot be empty');
      return;
    }

    try {
      const { access_token } = await getAccessToken(user.id);
      if (!access_token) {
        throw new Error('Failed to get access token');
      }

      // Bersihkan input depreciationRate: hapus %, ganti koma dengan titik, lalu konversi ke number
      let cleanedDepreciationRate = depreciationRate.replace('%', '').replace(',', '.').trim();
      const depreciationRateNumber = Number(cleanedDepreciationRate);

      const res = await addAsset(access_token, assetName, assetDescription, assetCategoryId, assetCurrency, depreciationRateNumber, user.id);
      if (Math.floor(res.status / 100) !== 2) {
        throw new Error('Failed to add asset');
      }

      assets = [...assets, res.data[0]];
      refreshDerivedData();

    } catch (err) {
      console.error('Failed to add asset:', err);
    }
  }

  async function handleDeleteAsset(assetId: string) {
    if (deletingAssetId) return;

    const confirmed = confirm('Are you sure you want to delete this asset?');
    if (!confirmed) {
      return;
    }

    const { user } = await getCurrentUser();
    if (!user) {
      goto('/login');
      return;
    }

    deletingAssetId = String(assetId);
    try {
      const { access_token } = await getAccessToken(user.id);
      if (!access_token) {
        throw new Error('Failed to get access token');
      }

      const res = await deleteAsset(access_token, assetId);
      if (Math.floor(res.status / 100) !== 2) {
        throw new Error('Failed to delete asset');
      }

      assets = assets.filter((asset: any) => asset.id !== assetId);
      refreshDerivedData();

    } catch (err) {
      console.error('Failed to delete asset:', err);
    } finally {
      deletingAssetId = '';
    }
  }

  async function handleAddAssetHistory() {
    const { user } = await getCurrentUser();
    if (!user) {
      goto('/login');
      return;
    }

    if (String(newHistory.year).trim() === '') {
      alert('Year cannot be empty');
      return;
    }

    if (newHistory.month.trim() === '') {
      alert('Month cannot be empty');
      return;
    }

    if (String(newHistory.value).trim() === '') {
      alert('Value cannot be empty');
      return;
    }

    if (String(newHistory.value_in_currency).trim() === '') {
      alert('Value in currency cannot be empty');
      return;
    }

    try {
      const { access_token } = await getAccessToken(user.id);
      if (!access_token) {
        throw new Error('Failed to get access token');
      }

      let res;
          res = await addAssetHistory(
            access_token,
            selectedAsset.id,
            newHistory.month.toString(),
            newHistory.year.toString(),
            (() => {
              // Ganti koma dengan titik
              let val = String(newHistory.value).replaceAll(',', '.');
              // Cek apakah ada titik desimal
              if (val.includes('.')) {
                // Pisahkan bagian desimal
                const [intPart, decPart] = val.split('.');
                // Jika ada lebih dari 8 digit di belakang koma, potong jadi 8
                if (decPart.length > 8) {
                  return Number(intPart + '.' + decPart.slice(0, 8));
                }
              }
              return Number(val);
            })(),
            (() => {
              let val = String(newHistory.value_in_currency).replaceAll(',', '.');
              return Number(val);
            })(),
            newHistory.note
          );
          if (Math.floor(res.status / 100) !== 2) {
            throw new Error('Failed to add asset history for asset ' + selectedAsset.name);
          }

        const created = res.data?.[0];
        if (!created) {
          throw new Error('Server tidak mengembalikan data riwayat baru');
        }

        assetHistory = [...assetHistory, created];
        const assetId = String(selectedAsset.id);
        expandedHistory = { ...expandedHistory, [assetId]: true };
        showAddAssetHistoryModal = false;
        refreshDerivedData();

    } catch (err) {
      console.error('Failed to add asset history:', err);
      alert('Failed to add asset history');
    }
  }

  async function handleDeleteAssetHistory(assetHistoryId: string) {
    if (deletingHistoryId) return;

    const { user } = await getCurrentUser();
    if (!user) {
      goto('/login');
      return;
    }

    const historyId = String(assetHistoryId);
    deletingHistoryId = historyId;
    try {
      const { access_token } = await getAccessToken(user.id);
      if (!access_token) {
        throw new Error('Failed to get access token');
      }

      const res = await deleteAssetHistory(access_token, historyId);
      if (Math.floor(res.status / 100) !== 2) {
        throw new Error('Failed to delete asset history');
      }

      assetHistory = assetHistory.filter((history) => String(history.id) !== historyId);
      refreshDerivedData();

    } catch (err) {
      console.error('Failed to delete asset history:', err);
      alert('Failed to delete asset history');
    } finally {
      deletingHistoryId = '';
    }
  }

</script>

<svelte:head>
  <title>Dashboard - Asset Tracker</title>
</svelte:head>

{#if loading}
  <div class="loading-container">
    <div class="loading-spinner" aria-hidden="true"></div>
    <h3 class="loading-title">Memuat data...</h3>
  </div>
{/if}

{#if !loading}
<div class="dashboard-shell">
  <section class="view-header">
    <div class="view-header__text">
      <p class="view-eyebrow">{getViewEyebrow(activeView)}</p>
      <h1 class="view-title">{getViewTitle(activeView)}</h1>
    </div>
    {#if activeView === 'data'}
      <div class="view-header__actions">
        <select class="input input-compact" bind:value={zeroValueAsset} aria-label="Filter aset nol">
          <option value="hide">Sembunyikan nilai 0</option>
          <option value="show">Tampilkan nilai 0</option>
        </select>
      </div>
    {/if}
  </section>

  {#if activeView === 'statistics'}
    <section class="summary-grid" aria-label="Ringkasan keuangan">
      <article class="summary-card summary-card--primary">
        <span class="summary-label">Net Worth</span>
        <strong class="summary-value">IDR {netWorth.toLocaleString('id-ID')}</strong>
      </article>
      <article class="summary-card">
        <span class="summary-label">Total Aset</span>
        <strong class="summary-value">IDR {totalAssets.toLocaleString('id-ID')}</strong>
      </article>
      <article class="summary-card summary-card--danger">
        <span class="summary-label">Total Hutang</span>
        <strong class="summary-value">IDR {totalLiabilities.toLocaleString('id-ID')}</strong>
      </article>
    </section>

    <section class="panel" aria-label="Filter statistik">
      <div class="panel-heading">
        <Icon icon="mdi:filter-variant" width="18" height="18" />
        <span>Filter Chart</span>
      </div>
      <div class="filter-stack">
        <select class="input" bind:value={selectedChartCategoryId} on:change={() => handleFilterChart()}>
          <option value="" disabled selected>Pilih Kategori</option>
          <option value="all">Semua Kategori</option>
          {#each assetCategories as category}
            <option value={category.id}>{category.name}</option>
          {/each}
        </select>
        <div class="filter-row">
          <select id="startYear" class="input" bind:value={startYear} on:change={async () => { await handleFilterChart(); }}>
            <option value="" disabled selected={startYear === ''}>Tahun Awal</option>
            {#each Array.from({ length: 11 }, (_, i) => currentYear - 5 + i) as year}
              <option value={year} selected={+startYear === year}>{year}</option>
            {/each}
          </select>
          <select id="endYear" class="input" bind:value={endYear} on:change={async () => { await handleFilterChart(); }}>
            <option value="" disabled selected={endYear === ''}>Tahun Akhir</option>
            {#each Array.from({ length: 11 }, (_, i) => currentYear - 5 + i) as year}
              <option value={year} selected={+endYear === year}>{year}</option>
            {/each}
          </select>
        </div>
        <select class="input" bind:value={chartGroupBy} aria-label="Grouping chart">
          <option value="mom">Month to Month (MoM)</option>
          <option value="yoy">Year over Year (YoY)</option>
        </select>
      </div>
    </section>

    {#if dataChart.length > 0}
      <div class="chart-grid">
        <section class="chart-card chart-card--wide">
          <h2 class="chart-title">Pertumbuhan Aset {chartGroupBy === 'yoy' ? '(YoY)' : '(MoM)'}</h2>
          <div class="chart-body">
            <AssetGrowthChart assetHistory={dataChart} groupBy={chartGroupBy} />
          </div>
        </section>
        {#if selectedChartCategoryId !== 'all'}
          <section class="chart-card chart-card--wide">
            <h2 class="chart-title">Nilai Aset {chartGroupBy === 'yoy' ? '(YoY)' : '(MoM)'}</h2>
            <div class="chart-body">
              <AssetValueChart assetHistory={dataChart} groupBy={chartGroupBy} />
            </div>
          </section>
        {/if}
        {#if selectedChartCategoryId === 'all'}
          <div class="alloc-row">
            <section class="chart-card">
              <h2 class="chart-title">Alokasi Aset</h2>
              <div class="chart-body chart-body--donut">
                <AssetAllocationPie assets={assets} assetCategories={assetCategories} />
              </div>
            </section>
            <section class="chart-card">
              <h2 class="chart-title">Alokasi Tanpa Hutang</h2>
              <div class="chart-body chart-body--donut">
                <AssetAllocationDoughnutExLiability assets={assets} assetCategories={assetCategories} />
              </div>
            </section>
            <section class="chart-card">
              <h2 class="chart-title">Hutang vs Non-Hutang</h2>
              <div class="chart-body chart-body--donut">
                <AssetAllocationPieLiabilityvsNon assets={assets} assetCategories={assetCategories} />
              </div>
            </section>
          </div>
        {/if}
      </div>
    {:else if selectedChartCategoryId !== 'all'}
      <section class="empty-state">
        <Icon icon="mdi:chart-line-variant" width="40" height="40" />
        <p>Belum ada data chart. Pilih kategori atau rentang tahun lain.</p>
      </section>
    {/if}

    <section class="chart-card chart-card--wide custom-chart">
      <div class="custom-chart__header">
        <div>
          <h2 class="chart-title">Chart Kustom</h2>
          <p class="custom-chart__hint">Tidak terpengaruh filter kategori/tahun di atas. Hover irisan untuk lihat detail.</p>
        </div>
        <div class="custom-chart__actions">
          <select class="input input-compact" bind:value={customChartGroupBy} aria-label="Grouping chart kustom">
            <option value="asset">Per Aset</option>
            <option value="category">Per Kategori</option>
          </select>
          <button type="button" class="custom-chart__toggle" on:click={toggleCustomFilter}>
            <Icon icon={customFilterOpen ? 'mdi:chevron-up' : 'mdi:filter-variant'} width="16" height="16" />
            Filter
            {#if excludedAssetIds.length > 0}
              ({excludedAssetIds.length})
            {/if}
          </button>
          {#if excludedAssetIds.length > 0}
            <button type="button" class="custom-chart__reset" on:click={resetExcludedAssets}>Reset</button>
          {/if}
        </div>
      </div>
      {#if customFilterOpen}
        <div class="exclude-list">
          {#each assetCategories as category (category.id)}
            {@const categoryAssets = getAssetsByCategory(category.id)}
            {#if categoryAssets.length > 0}
              <div class="exclude-group">
                <p class="exclude-group__name">{category.name}</p>
                <div class="exclude-chips">
                  {#each categoryAssets as asset (asset.id)}
                    <label class="exclude-chip" class:exclude-chip--on={excludedAssetIds.includes(String(asset.id))}>
                      <input
                        type="checkbox"
                        checked={excludedAssetIds.includes(String(asset.id))}
                        on:change={() => toggleExcludeAsset(asset.id)}
                      />
                      {asset.name}
                    </label>
                  {/each}
                </div>
              </div>
            {/if}
          {/each}
        </div>
      {/if}
      <div class="chart-body chart-body--donut">
        {#key `${customChartGroupBy}|${excludedAssetIds.join('|')}`}
          <AssetCustomDonut
            assets={assets}
            assetCategories={assetCategories}
            excludeAssetIds={excludedAssetIds}
            groupBy={customChartGroupBy}
          />
        {/key}
      </div>
    </section>
  {/if}

  {#if activeView === 'compounding'}
    <section class="compounding-grid">
      <div class="compounding-left-stack">
        <article class="chart-card compounding-form-card">
          <h2 class="chart-title">Input Simulasi</h2>
          <div class="compounding-form-grid">
            <label class="compounding-field">
              Modal Awal (IDR)
              <input class="input" type="number" min="0" step="100000" bind:value={compoundingInitialAmount} />
            </label>
            <label class="compounding-field">
              Setoran Bulanan (IDR)
              <input class="input" type="number" min="0" step="100000" bind:value={compoundingMonthlyContribution} />
            </label>
            <label class="compounding-field">
              Bunga Tahunan (%)
              <input class="input" type="number" min="0" step="0.1" bind:value={compoundingAnnualRate} />
            </label>
            <label class="compounding-field">
              Jangka Waktu (Tahun)
              <input class="input" type="number" min="1" max="60" step="1" bind:value={compoundingYears} />
            </label>
            <label class="compounding-field">
              Frekuensi Compounding / Tahun
              <select class="input" bind:value={compoundingPerYear}>
                <option value={1}>1x (Tahunan)</option>
                <option value={2}>2x (Semester)</option>
                <option value={4}>4x (Kuartal)</option>
                <option value={12}>12x (Bulanan)</option>
                <option value={365}>365x (Harian)</option>
              </select>
            </label>
          </div>
          <p class="compounding-note">
            Simulasi asumsi setoran dilakukan di akhir bulan, lalu di-compound otomatis tiap bulan.
          </p>
        </article>

        <article class="chart-card compounding-source-card">
          <h2 class="chart-title">Isi Modal Awal dari Data Aset</h2>
          <div class="compounding-source-grid">
            <label class="compounding-field">
              Filter Kategori
              <select class="input" bind:value={compoundingAssetSourceCategoryId}>
                <option value="all">Ringkasan Global</option>
                {#each assetCategories as category}
                  <option value={category.id}>{category.name}</option>
                {/each}
              </select>
            </label>

            <label class="compounding-field">
              List Aset / Total Kategori
              <div class="compounding-source-row">
                <select class="input" bind:value={compoundingAssetSourceId} disabled={compoundingSourceOptions.length === 0}>
                  {#if compoundingSourceOptions.length === 0}
                    <option value="">Belum ada aset di kategori ini</option>
                  {:else}
                    {#each compoundingSourceOptions as source}
                      <option value={source.id}>{source.label}</option>
                    {/each}
                  {/if}
                </select>
                <button type="button" class="compounding-source-btn" on:click={applyCompoundingSource} disabled={compoundingSourceOptions.length === 0}>
                  Gunakan
                </button>
              </div>
            </label>
          </div>

          <div class="compounding-average">
            <button
              type="button"
              class="compounding-source-btn compounding-source-btn--primary"
              on:click={applyCategoryHistoryAverage}
            >
              Hitung Rata-rata Setoran & Bunga
            </button>

            {#if compoundingHistoryEstimateError}
              <p class="compounding-average__error">{compoundingHistoryEstimateError}</p>
            {/if}

            {#if compoundingHistoryEstimate}
              <div class="compounding-average__result">
                <p>Rata-rata Setoran Bulanan: <strong>{formatIdr(compoundingHistoryEstimate.monthlyContribution)}</strong></p>
                <p>Rata-rata Bunga Tahunan: <strong>{compoundingHistoryEstimate.annualRate}%</strong></p>
                <p class="compounding-average__hint">
                  Berdasarkan {compoundingHistoryEstimate.sampleMonths} bulan riwayat aktual
                  {compoundingHistoryEstimate.method === 'price'
                    ? ' (estimasi dari perubahan harga unit).'
                    : ' (estimasi dari perubahan saldo kategori).'}
                </p>
              </div>
            {/if}
          </div>
        </article>
      </div>

      <article class="chart-card compounding-result-card">
        <h2 class="chart-title">Hasil Proyeksi</h2>
        <section class="compounding-summary-grid">
          <article class="summary-card summary-card--primary">
            <span class="summary-label">Nilai Akhir</span>
            <strong class="summary-value">IDR {Math.round(compoundingFinalBalance).toLocaleString('id-ID')}</strong>
          </article>
          <article class="summary-card">
            <span class="summary-label">Total Setoran</span>
            <strong class="summary-value">IDR {Math.round(compoundingTotalContribution).toLocaleString('id-ID')}</strong>
          </article>
          <article class="summary-card">
            <span class="summary-label">Bunga Terkumpul</span>
            <strong class="summary-value">IDR {Math.round(compoundingTotalInterest).toLocaleString('id-ID')}</strong>
          </article>
        </section>
        <div class="compounding-chart-body">
          <CompoundingGrowthChart points={compoundingGrowthPoints} />
        </div>
      </article>
    </section>
  {/if}

  {#if activeView === 'rebalancing'}
    <section class="rebalancing-grid">
      <div class="rebalancing-left-stack">
        <article class="chart-card">
          <div class="rebalancing-head">
            <div>
              <h2 class="chart-title">Label Aset</h2>
              <p class="rebalancing-note">
                Gabung kategori live + data manual. Donut update otomatis dari total tiap label.
              </p>
            </div>
            <button type="button" class="compounding-source-btn compounding-source-btn--primary" on:click={addRebalancingGroup}>
              <Icon icon="mdi:plus" width="16" height="16" />
              Tambah Label
            </button>
          </div>

          {#if rebalancingOverlapNames.length > 0}
            <p class="rebalancing-warn">
              Kategori dipakai di lebih dari 1 label: {rebalancingOverlapNames.join(', ')}. Nilainya dihitung dobel di donut.
            </p>
          {/if}

          {#if rebalancingGroups.length === 0}
            <p class="rebalancing-empty">
              Belum ada label. Contoh: Aset A = kategori BTC + Saham X manual; Aset B = Kendaraan + Saham Y.
            </p>
          {:else}
            <div class="rebalancing-group-list">
              {#each rebalancingComputed as group, index (group.id)}
                <section class="rebalancing-group" style={`--group-color: ${group.color}`}>
                  <header class="rebalancing-group__head">
                    <span class="rebalancing-group__swatch" aria-hidden="true"></span>
                    <input
                      class="input rebalancing-group__label"
                      type="text"
                      value={group.label}
                      placeholder={`Aset ${String.fromCharCode(65 + (index % 26))}`}
                      aria-label="Nama label aset"
                      on:input={(event) =>
                        updateRebalancingLabel(group.id, (event.currentTarget as HTMLInputElement).value)}
                    />
                    <button
                      type="button"
                      class="icon-btn icon-btn--danger"
                      title="Hapus label"
                      on:click={() => removeRebalancingGroup(group.id)}
                    >
                      <Icon icon="mdi:trash-can-outline" width="16" height="16" />
                    </button>
                  </header>

                  <div class="rebalancing-colors" role="listbox" aria-label="Warna label">
                    {#each REBALANCING_PALETTE as color}
                      <button
                        type="button"
                        class="rebalancing-color"
                        class:rebalancing-color--on={group.color === color}
                        style={`background: ${color}`}
                        aria-label={`Pilih warna ${color}`}
                        on:click={() => updateRebalancingColor(group.id, color)}
                      ></button>
                    {/each}
                  </div>

                  <p class="rebalancing-sub">Kategori (nilai dari data aset)</p>
                  {#if assetCategories.length === 0}
                    <p class="rebalancing-empty rebalancing-empty--sm">Belum ada kategori. Tambah dulu di Data Aset.</p>
                  {:else}
                    <div class="exclude-chips">
                      {#each assetCategories as category (category.id)}
                        {@const categoryId = String(category.id)}
                        {@const selected = group.categoryIds.includes(categoryId)}
                        {@const overlap = rebalancingOverlapIds.includes(categoryId)}
                        <label
                          class="exclude-chip rebalancing-chip"
                          class:rebalancing-chip--on={selected}
                          class:rebalancing-chip--overlap={selected && overlap}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            on:change={() => toggleRebalancingCategory(group.id, categoryId)}
                          />
                          {category.name}
                          <span class="rebalancing-chip__value">
                            {Math.round(categoryValueFromAssets(assets, categoryId)).toLocaleString('id-ID')}
                          </span>
                        </label>
                      {/each}
                    </div>
                  {/if}

                  <p class="rebalancing-sub">Data manual</p>
                  <div class="rebalancing-extras">
                    {#each group.extras as extra (extra.id)}
                      <div class="rebalancing-extra">
                        <input
                          class="input"
                          type="text"
                          value={extra.name}
                          placeholder="Saham X"
                          aria-label="Nama data manual"
                          on:input={(event) =>
                            updateRebalancingExtra(group.id, extra.id, {
                              name: (event.currentTarget as HTMLInputElement).value
                            })}
                        />
                        <input
                          class="input"
                          type="number"
                          min="0"
                          step="1000"
                          value={extra.value || ''}
                          placeholder="Nilai"
                          aria-label="Nilai data manual"
                          on:input={(event) =>
                            updateRebalancingExtra(group.id, extra.id, {
                              value: Number((event.currentTarget as HTMLInputElement).value) || 0
                            })}
                        />
                        <button
                          type="button"
                          class="icon-btn icon-btn--danger"
                          title="Hapus data manual"
                          on:click={() => removeRebalancingExtra(group.id, extra.id)}
                        >
                          <Icon icon="mdi:close" width="16" height="16" />
                        </button>
                      </div>
                    {/each}
                    <button type="button" class="rebalancing-add-extra" on:click={() => addRebalancingExtra(group.id)}>
                      <Icon icon="mdi:plus" width="16" height="16" />
                      Tambah data manual
                    </button>
                  </div>

                  <footer class="rebalancing-group__foot">
                    <span>{formatIdr(group.value)}</span>
                    <strong>{formatPercent(group.percent)}</strong>
                  </footer>
                  {#if group.parts.length > 0}
                    <ul class="rebalancing-parts">
                      {#each group.parts as part, partIndex (`${group.id}-${part.kind}-${partIndex}`)}
                        <li>
                          <span>{part.kind === 'category' ? 'Kategori' : 'Manual'}: {part.name}</span>
                          <span>{Math.round(part.value).toLocaleString('id-ID')}</span>
                        </li>
                      {/each}
                    </ul>
                  {/if}
                </section>
              {/each}
            </div>
          {/if}
        </article>
      </div>

      <article class="chart-card rebalancing-chart-card">
        <h2 class="chart-title">Donut Alokasi</h2>
        <p class="rebalancing-note">Total dinamis dari semua label. Persentase dihitung otomatis.</p>
        <div class="chart-body chart-body--donut">
          <RebalancingDonut slices={rebalancingSlices} />
        </div>
        {#if rebalancingComputed.length > 0}
          <ul class="rebalancing-legend">
            {#each rebalancingComputed as group (group.id)}
              <li>
                <span class="rebalancing-legend__dot" style={`background: ${group.color}`}></span>
                <span class="rebalancing-legend__name">{group.label.trim() || 'Tanpa label'}</span>
                <span class="rebalancing-legend__value">{formatIdr(group.value)}</span>
                <strong class="rebalancing-legend__pct">{formatPercent(group.percent)}</strong>
              </li>
            {/each}
          </ul>
          <p class="rebalancing-total">Total {formatIdr(rebalancingTotal)}</p>
        {/if}
      </article>
    </section>
  {/if}

  {#if activeView === 'data'}
    {#if visibleCategories.length > 0}
      <div class="data-split">
        <aside class="category-pane">
          {#each visibleCategories as category (category.id)}
            <button
              type="button"
              class="category-item"
              class:category-item--active={selectedCategoryId === category.id}
              on:click={() => selectCategory(category.id)}
            >
              <span class="category-item__row">
                <span class="category-item__name">{category.name}</span>
                {#if category.is_liability}
                  <span class="badge badge--danger">Hutang</span>
                {/if}
              </span>
              <span class="category-item__total">{(categoryTotalsById[String(category.id)] ?? 0).toLocaleString('id-ID')}</span>
            </button>
          {/each}
        </aside>
        <div class="asset-pane">
          {#if selectedCategoryData}
            {@const category = selectedCategoryData}
            <article class="category-card">
              <header class="category-header">
                <div class="category-meta">
                  <button
                    type="button"
                    class="category-name-btn"
                    on:click={() => {
                      showUpdateCategoryModal = true;
                      selectedCategory = category;
                    }}
                  >
                    {category.name}
                    {#if category.is_liability}
                      <span class="badge badge--danger">Hutang</span>
                    {/if}
                    <Icon icon="mdi:pencil-outline" width="16" height="16" />
                  </button>
                  {#if category.description}
                    <p class="category-desc">{category.description}</p>
                  {/if}
                </div>
                <div class="category-actions">
                  <button
                    type="button"
                    class="icon-btn icon-btn--primary"
                    title="Tambah Aset"
                    on:click={() => openAddAsset(category.id)}
                  >
                    <Icon icon="mdi:plus" width="20" height="20" />
                  </button>
                  {#if getAssetsByCategory(category.id).length === 0}
                    <button
                      type="button"
                      class="icon-btn icon-btn--danger"
                      title={deletingCategoryId === String(category.id) ? 'Menghapus...' : 'Hapus Kategori'}
                      disabled={!!deletingCategoryId}
                      aria-busy={deletingCategoryId === String(category.id)}
                      on:click={() => handleDeleteCategory(category.id)}
                    >
                      {#if deletingCategoryId === String(category.id)}
                        <span class="btn-spinner btn-spinner--sm" aria-hidden="true"></span>
                      {:else}
                        <Icon icon="mdi:trash-can-outline" width="18" height="18" />
                      {/if}
                    </button>
                  {/if}
                </div>
              </header>
              <div class="card-scroll">
                {#if selectedCategoryAssets.length > 0}
                  {#each selectedCategoryAssets as asset (asset.id)}
                    {@const assetHistories = historiesByAssetId[String(asset.id)] ?? { all: [], visible: [] }}
                    <section class="asset-card">
                      <div class="asset-header">
                        <div>
                          <h3 class="asset-name">{asset.name}</h3>
                          {#if asset.description}
                            <p class="asset-desc">{asset.description}</p>
                          {/if}
                          {#if asset.depreciation_rate}
                            <p class="asset-depreciation">Depresiasi: {asset.depreciation_rate}% / bulan</p>
                          {/if}
                        </div>
                        <p class="asset-value">{asset.currency} {Number(asset.total_value).toLocaleString('id-ID')}</p>
                      </div>
                      <div class="asset-status">
                        <span class="update-chip" class:update-chip--stale={asset.is_stale}>
                          {asset.is_stale ? 'Belum update bulan ini' : 'Sudah update'}
                        </span>
                        <span class="update-meta">Terakhir update: {formatLastUpdate(asset)}</span>
                      </div>
                      <div class="history-list">
                        {#if assetHistories.all.length > 0}
                          <button type="button" class="history-toggle" on:click={() => toggleHistory(asset.id)}>
                            <span>Riwayat ({assetHistories.all.length})</span>
                            <Icon icon={expandedHistory[String(asset.id)] ? 'mdi:chevron-up' : 'mdi:chevron-down'} width="18" height="18" />
                          </button>
                          {#if expandedHistory[String(asset.id)]}
                            <div class="history-scroll">
                              {#each assetHistories.visible as history (history.id)}
                                <div class="history-item">
                                  <div class="history-main">
                                    <span class="history-date">{monthLabels[Number(history.month) - 1]} {history.year}</span>
                                    <span class="history-amount">{Number(history.value_in_currency).toLocaleString('id-ID')}</span>
                                  </div>
                                  <div class="history-sub">
                                    <span>Qty: {history.value}</span>
                                    {#if history.note}
                                      <span class="history-note">{history.note}</span>
                                    {/if}
                                  </div>
                                  <button
                                    type="button"
                                    class="history-delete"
                                    title={deletingHistoryId === String(history.id) ? 'Menghapus...' : 'Hapus riwayat'}
                                    disabled={!!deletingHistoryId}
                                    aria-busy={deletingHistoryId === String(history.id)}
                                    on:click={() => handleDeleteAssetHistory(history.id)}
                                  >
                                    {#if deletingHistoryId === String(history.id)}
                                      <span class="btn-spinner btn-spinner--sm" aria-hidden="true"></span>
                                    {:else}
                                      <Icon icon="mdi:trash-can-outline" width="16" height="16" />
                                    {/if}
                                  </button>
                                </div>
                              {/each}
                              {#if assetHistories.all.length > assetHistories.visible.length}
                                <p class="history-more-hint">
                                  Menampilkan {HISTORY_VISIBLE_MONTHS} bulan terakhir.
                                  Riwayat lebih lama bisa dicek di modul Statistik.
                                </p>
                              {/if}
                            </div>
                          {/if}
                        {:else}
                          <button
                            type="button"
                            class="history-empty"
                            disabled={!!deletingAssetId}
                            aria-busy={deletingAssetId === String(asset.id)}
                            on:click={() => handleDeleteAsset(asset.id)}
                          >
                            {#if deletingAssetId === String(asset.id)}
                              <span class="btn-spinner btn-spinner--sm" aria-hidden="true"></span>
                              Menghapus aset...
                            {:else}
                              <Icon icon="mdi:trash-can-outline" width="16" height="16" />
                              Hapus aset (belum ada riwayat)
                            {/if}
                          </button>
                        {/if}
                        <button
                          type="button"
                          class="history-add"
                          on:click={() => {
                            showAddAssetHistoryModal = true;
                            selectedAsset = asset;
                            checkDepreciationRate(asset);
                          }}
                        >
                          <Icon icon="mdi:plus" width="18" height="18" />
                          Tambah riwayat
                        </button>
                      </div>
                    </section>
                  {/each}
                {:else}
                  <p class="category-empty">Belum ada aset di kategori ini.</p>
                {/if}
              </div>
            </article>
          {/if}
        </div>
      </div>

    {:else}
      <section class="empty-state">
        <Icon icon="mdi:folder-open-outline" width="40" height="40" />
        <p>
          {assetCategories.length > 0
            ? 'Semua kategori disembunyikan karena nilainya 0.'
            : 'Belum ada kategori. Tambahkan kategori pertama Anda.'}
        </p>
      </section>
    {/if}
    <button type="button" class="add-category-btn" on:click={() => { showAddCategoryModal = true; }}>
      <Icon icon="mdi:folder-plus-outline" width="20" height="20" />
      Tambah Kategori
    </button>
  {/if}

  {#if showAppMenu}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="app-menu-backdrop" on:click={closeAppMenu} role="presentation"></div>
  {/if}

  <nav class="floating-nav" aria-label="Navigasi utama">
    {#if showAppMenu}
      <div class="app-menu-sheet">
        <p class="app-menu-label">Menu</p>
        <div class="app-menu-grid">
          <button type="button" class="app-menu-item" class:app-menu-item--active={activeView === 'data'} on:click={() => setActiveView('data')}>
            <span class="app-menu-icon app-menu-icon--blue"><Icon icon="mdi:database-outline" width="24" height="24" /></span>
            <span>Data</span>
          </button>
          <button type="button" class="app-menu-item" class:app-menu-item--active={activeView === 'statistics'} on:click={() => setActiveView('statistics')}>
            <span class="app-menu-icon app-menu-icon--violet"><Icon icon="mdi:chart-areaspline" width="24" height="24" /></span>
            <span>Statistik</span>
          </button>
          <button type="button" class="app-menu-item" class:app-menu-item--active={activeView === 'compounding'} on:click={() => setActiveView('compounding')}>
            <span class="app-menu-icon app-menu-icon--indigo"><Icon icon="mdi:chart-bell-curve-cumulative" width="24" height="24" /></span>
            <span>Compounding</span>
          </button>
          <button type="button" class="app-menu-item" class:app-menu-item--active={activeView === 'rebalancing'} on:click={() => setActiveView('rebalancing')}>
            <span class="app-menu-icon app-menu-icon--amber"><Icon icon="mdi:chart-donut" width="24" height="24" /></span>
            <span>Rebalancing</span>
          </button>
          <button type="button" class="app-menu-item" on:click={() => { closeAppMenu(); showAddCategoryModal = true; }}>
            <span class="app-menu-icon app-menu-icon--green"><Icon icon="mdi:folder-plus-outline" width="24" height="24" /></span>
            <span>Kategori</span>
          </button>
          <button type="button" class="app-menu-item" on:click={() => { closeAppMenu(); showAddAssetModal = true; }}>
            <span class="app-menu-icon app-menu-icon--amber"><Icon icon="mdi:plus-box-outline" width="24" height="24" /></span>
            <span>Aset</span>
          </button>
        </div>
      </div>
    {/if}
    <div class="floating-dock">
      <button type="button" class="dock-btn" class:dock-btn--active={activeView === 'data'} on:click={() => setActiveView('data')}>
        <Icon icon="mdi:database-outline" width="22" height="22" />
        <span>Data</span>
      </button>
      <button type="button" class="dock-menu-btn" class:dock-menu-btn--open={showAppMenu} aria-label="Buka menu aplikasi" aria-expanded={showAppMenu} on:click={toggleAppMenu}>
        <Icon icon={showAppMenu ? 'mdi:close' : 'mdi:apps'} width="26" height="26" />
      </button>
      <button type="button" class="dock-btn" class:dock-btn--active={activeView === 'statistics'} on:click={() => setActiveView('statistics')}>
        <Icon icon="mdi:chart-areaspline" width="22" height="22" />
        <span>Statistik</span>
      </button>
    </div>
  </nav>

  <div class="fab-root">
    {#if fabOpen}
      <div class="fab-menu">
        <button type="button" class="fab-action" on:click={openAddCategory}>
          <span>Tambah Kategori</span>
          <span class="fab-action__icon fab-action__icon--green">
            <Icon icon="mdi:folder-plus-outline" width="20" height="20" />
          </span>
        </button>
        <button type="button" class="fab-action" on:click={() => openAddAsset()}>
          <span>Tambah Aset</span>
          <span class="fab-action__icon fab-action__icon--blue">
            <Icon icon="mdi:plus-box-outline" width="20" height="20" />
          </span>
        </button>
      </div>
    {/if}
    <button
      type="button"
      class="fab-main"
      class:fab-main--open={fabOpen}
      aria-label="Aksi cepat"
      aria-expanded={fabOpen}
      on:click={toggleFab}
    >
      <Icon icon={fabOpen ? 'mdi:close' : 'mdi:plus'} width="26" height="26" />
    </button>
  </div>
</div>
{/if}

<!-- Add Category Modal -->
<Modal show={showAddCategoryModal} onClose={() => showAddCategoryModal = false}>
  <div class="modal-add-category">
    <h3 class="modal-title">New Category</h3>
    <form class="modal-form" on:submit|preventDefault={() => {
      handleAddCategory();
      showAddCategoryModal = false;
    }}>
      <div class="form-group">
        <input
          type="text"
          placeholder="Category Name"
          class="input"
          required
          bind:value={categoryName}
        />
      </div>
      <div class="form-group">
        <input
          type="text"
          placeholder="Description (Optional)"
          class="input"
          bind:value={categoryDescription}
        />
      </div>
      <div class="form-group">
        <table style="width: 100%; border-collapse: collapse;">
          <tbody>
            <tr>
              <td style="padding: 0.25rem 0; font-weight: 500;">Is Liability?</td>
              <td style="text-align: right; padding: 0.25rem 0;">
                <span class="switch">
                  <input
                    type="checkbox"
                    id="isLiability"
                    name="isLiability"
                    checked={isLiability}
                    style="display: none;"
                  />
                  <!-- svelte-ignore a11y_click_events_have_key_events -->
                  <!-- svelte-ignore a11y_no_static_element_interactions -->
                  <span aria-label="Toggle Liability" class="slider" on:click={() => { isLiability = !isLiability; }}></span>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <style>
        .switch {
          position: relative;
          display: inline-block;
          width: 40px;
          height: 22px;
        }
        .switch input:checked + .slider {
          background-color: #2563eb;
        }
        .switch input:focus + .slider {
          box-shadow: 0 0 1px #2563eb;
        }
        .slider {
          position: absolute;
          cursor: pointer;
          top: 0; left: 0; right: 0; bottom: 0;
          background-color: #ccc;
          transition: .3s;
          border-radius: 22px;
        }
        .slider:before {
          position: absolute;
          content: "";
          height: 16px;
          width: 16px;
          left: 3px;
          bottom: 3px;
          background-color: white;
          transition: .3s;
          border-radius: 50%;
        }
        .switch input:checked + .slider:before {
          transform: translateX(18px);
        }
      </style>
      <button
        type="submit"
        class="btn-primary btn-block">
        Add
      </button>
    </form>
  </div>
</Modal>

<!-- Update Category Modal -->
<Modal show={showUpdateCategoryModal} onClose={() => showUpdateCategoryModal = false}>
  <div class="modal-add-category">
    <h3 class="modal-title">Update Category</h3>
    <form class="modal-form" on:submit|preventDefault={() => {
      handleUpdateCategory();
      showUpdateCategoryModal = false;
    }}>
      <div class="form-group">
        <input
          type="text"
          placeholder="Category Name"
          class="input"
          required
          bind:value={selectedCategory.name}
        />
      </div>
      <div class="form-group">
        <input
          type="text"
          placeholder="Description (Optional)"
          class="input"
          bind:value={selectedCategory.description}
        />
      </div>
      <style>
        .switch {
          position: relative;
          display: inline-block;
          width: 40px;
          height: 22px;
        }
        .switch input:checked + .slider {
          background-color: #2563eb;
        }
        .switch input:focus + .slider {
          box-shadow: 0 0 1px #2563eb;
        }
        .slider {
          position: absolute;
          cursor: pointer;
          top: 0; left: 0; right: 0; bottom: 0;
          background-color: #ccc;
          transition: .3s;
          border-radius: 22px;
        }
        .slider:before {
          position: absolute;
          content: "";
          height: 16px;
          width: 16px;
          left: 3px;
          bottom: 3px;
          background-color: white;
          transition: .3s;
          border-radius: 50%;
        }
        .switch input:checked + .slider:before {
          transform: translateX(18px);
        }
      </style>
      <button
        type="submit"
        class="btn-primary btn-block">
        Update
      </button>
    </form>
  </div>
</Modal>

<!-- Add Asset Modal -->
<Modal show={showAddAssetModal} onClose={() => showAddAssetModal = false}>
  <div class="modal-add-asset">
    <h3 class="modal-title">New Asset</h3>
    <form class="modal-form" on:submit|preventDefault={() => {
      handleAddAsset();
      showAddAssetModal = false;
    }}>
      <div class="form-group">
        <input type="text" placeholder="Asset Name" class="input" required bind:value={assetName} />
      </div>
      <div class="form-group">
        <input type="text" placeholder="Asset Description" class="input" bind:value={assetDescription} />
      </div>
      <div class="form-group">
        {#if assetCategories.length > 0}
          <select class="input" bind:value={assetCategoryId}>
            <option value="" disabled selected>Select Category</option>
            {#each assetCategories as category}
              <option value={category.id}>{category.name}</option>
            {/each}
          </select>
        {/if}
      </div>
      <div class="form-group">
        <select class="input" bind:value={assetCurrency}>
          <option value="" disabled selected>Select Currency for Asset Value</option>
          <option value="IDR">IDR</option>
          <option value="USD">USD</option>
          <option value="EUR">EUR</option>
          <option value="GBP">GBP</option>
          <option value="JPY">JPY</option>
          <option value="AUD">AUD</option>
        </select>
      </div>
      <div class="form-group">
        <input type="text" placeholder="Depreciation % per Month (Optional)" class="input" bind:value={depreciationRate} />
        <small style="color: #9ca3af; font-size: 0.7em; margin-bottom: 0.5em; margin-left: 0.5em; display: block;">
          <i>Eg: Car: 1.5%, Laptop: 1.6%, Phone: 2.8%</i>
        </small>
      </div>
      <button type="submit" class="btn-primary btn-block">Add</button>
    </form>
  </div>
</Modal>

<!-- Add Asset History Modal -->
<Modal show={showAddAssetHistoryModal} onClose={() => showAddAssetHistoryModal = false}>
  <div class="modal-add-asset-history">
    <h3 class="modal-title">New Asset History</h3>
    <form class="modal-form" on:submit|preventDefault={() => {
      handleAddAssetHistory();
      showAddAssetHistoryModal = false;
    }}>
      <div class="form-group">
        <label for="year">Year</label>
        <select name="year" id="year" class="input" bind:value={newHistory.year}>
          {#each Array.from({ length: 11 }, (_, i) => {
            const currentYear = new Date().getFullYear();
            return currentYear - 5 + i;
          }) as year}
            <option value={year} selected={+newHistory.year === year}>{year}</option>
          {/each}
        </select>
      </div>
      <div class="form-group">
        <label for="month">Month</label>
        <select name="month" id="month" class="input" bind:value={newHistory.month}>
          <option value="" disabled selected>Select Month</option>
          <option value="1">January</option>
          <option value="2">February</option>
          <option value="3">March</option>
          <option value="4">April</option>
          <option value="5">May</option>
          <option value="6">June</option>
          <option value="7">July</option>
          <option value="8">August</option>
          <option value="9">September</option>
          <option value="10">October</option>
          <option value="11">November</option>
          <option value="12">December</option>
        </select>
      </div>
        <div class="form-group">
          <label for="assetId">{selectedAsset.name} {#if selectedAsset.description} ({selectedAsset.description}) {/if}</label>
          <input type="text" placeholder="Asset Value" class="input" required bind:value={newHistory.value} />
          <input type="number" placeholder="Asset Value in Currency" class="input" required bind:value={newHistory.value_in_currency} on:input={handleOnTypeInputNumber} />
          <small style="color: #9ca3af; font-size: 0.7em; margin-bottom: 0.5em; margin-left: 0.5em; display: block;">
            <i>Currency Format: {selectedAsset.currency} {displayValueCurrency}</i>
          </small>
          <input type="text" placeholder="Note" class="input" bind:value={newHistory.note} />
        </div>
      <button
        type="submit"
        class="btn-primary btn-block">
        Add
      </button>
    </form>
  </div>
</Modal>

<style>
  .dashboard-shell {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding-bottom: 1rem;
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
  }

  .chart-grid {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .alloc-row {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  .data-split {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0.85rem;
    align-items: start;
    width: 100%;
  }

  .category-pane {
    background: #fff;
    border: 1px solid #e8eef6;
    border-radius: 1rem;
    padding: 0.5rem;
    min-width: 0;
  }

  .category-item {
    width: 100%;
    border: none;
    background: transparent;
    color: #475569;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.12rem;
    padding: 0.7rem 0.8rem;
    border-radius: 0.8rem;
    cursor: pointer;
    text-align: left;
  }

  .category-item:hover {
    background: #f8fafc;
  }

  .category-item--active {
    background: #eff6ff;
    color: #1d4ed8;
  }

  .category-item__row {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    width: 100%;
  }

  .category-item__name {
    font-size: 0.88rem;
    font-weight: 600;
  }

  .category-item__total {
    font-size: 0.75rem;
    color: #64748b;
  }

  .category-item--active .category-item__total {
    color: #3b82f6;
  }

  .asset-pane {
    min-width: 0;
  }

  .asset-pane .category-card {
    margin: 0;
  }

  .custom-chart {
    margin-top: 0.25rem;
  }

  .custom-chart__header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
    margin-bottom: 0.85rem;
  }

  .custom-chart__hint {
    margin: 0.25rem 0 0;
    font-size: 0.78rem;
    color: #64748b;
    line-height: 1.4;
  }

  .custom-chart__actions {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-shrink: 0;
  }

  .custom-chart__toggle {
    border: 1px solid #dbe3ef;
    background: #fff;
    color: #334155;
    border-radius: 999px;
    padding: 0.35rem 0.75rem;
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }

  .custom-chart__toggle:hover,
  .custom-chart__reset:hover {
    background: #f8fafc;
  }

  .custom-chart__reset {
    border: 1px solid #dbe3ef;
    background: #fff;
    color: #334155;
    border-radius: 999px;
    padding: 0.35rem 0.75rem;
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }

  .exclude-list {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
    max-height: 12rem;
    overflow: auto;
    margin-bottom: 0.9rem;
    padding: 0.7rem 0.8rem;
    background: #f8fafc;
    border: 1px solid #e8eef6;
    border-radius: 0.85rem;
  }

  .exclude-group__name {
    margin: 0 0 0.35rem;
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #94a3b8;
  }

  .exclude-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .exclude-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.75rem;
    font-weight: 600;
    color: #475569;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 999px;
    padding: 0.28rem 0.65rem;
    cursor: pointer;
  }

  .exclude-chip input {
    margin: 0;
  }

  .exclude-chip--on {
    background: #fef2f2;
    border-color: #fecaca;
    color: #b91c1c;
    text-decoration: line-through;
  }

  .view-header {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    width: 100%;
    gap: 0.65rem;
    box-sizing: border-box;
  }

  .view-header__text {
    width: 100%;
    min-width: 0;
  }

  .view-header__actions {
    width: 100%;
  }

  .view-eyebrow {
    margin: 0;
    font-size: clamp(0.65rem, 2.8vw, 0.72rem);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #94a3b8;
  }

  .view-title {
    margin: 0.15rem 0 0;
    font-size: clamp(1.05rem, 5vw, 1.35rem);
    font-weight: 700;
    color: #0f172a;
    letter-spacing: -0.02em;
    line-height: 1.25;
    word-break: break-word;
    overflow-wrap: anywhere;
  }

  .input-compact {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    font-size: clamp(0.75rem, 3.2vw, 0.85rem);
    padding: 0.55rem 0.75rem;
    box-sizing: border-box;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0.65rem;
  }

  .compounding-grid {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .compounding-left-stack {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .compounding-form-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0.65rem;
  }

  .compounding-field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: #475569;
  }

  .compounding-note {
    margin: 0.85rem 0 0;
    color: #64748b;
    font-size: 0.76rem;
    line-height: 1.5;
  }

  .compounding-source-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }

  .compounding-source-row {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.5rem;
    align-items: center;
  }

  .compounding-source-btn {
    border: 1px solid #dbe3ef;
    background: #fff;
    color: #334155;
    border-radius: 0.7rem;
    padding: 0.6rem 0.8rem;
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  .compounding-source-btn:hover {
    background: #f8fafc;
  }

  .compounding-source-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .compounding-source-btn--primary {
    background: linear-gradient(90deg, #4f8cff 0%, #2563eb 100%);
    color: #fff;
    border-color: transparent;
  }

  .compounding-source-btn--primary:hover {
    background: linear-gradient(90deg, #2563eb 0%, #1d4ed8 100%);
  }

  .compounding-average {
    margin-top: 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .compounding-average__error {
    margin: 0;
    font-size: 0.76rem;
    color: #b91c1c;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 0.6rem;
    padding: 0.5rem 0.6rem;
  }

  .compounding-average__result {
    border: 1px solid #e8eef6;
    border-radius: 0.75rem;
    background: #f8fafc;
    padding: 0.65rem 0.75rem;
  }

  .compounding-average__result p {
    margin: 0;
    font-size: 0.78rem;
    color: #334155;
  }

  .compounding-average__result p + p {
    margin-top: 0.35rem;
  }

  .compounding-average__hint {
    color: #64748b !important;
    font-size: 0.72rem !important;
  }

  .compounding-summary-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 0.65rem;
    margin-bottom: 0.8rem;
  }

  .compounding-chart-body {
    width: 100%;
  }

  .rebalancing-grid {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .rebalancing-left-stack {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
  }

  .rebalancing-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 0.85rem;
  }

  .rebalancing-head .compounding-source-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }

  .rebalancing-note {
    margin: 0.25rem 0 0;
    color: #64748b;
    font-size: 0.76rem;
    line-height: 1.5;
  }

  .rebalancing-warn {
    margin: 0 0 0.85rem;
    font-size: 0.76rem;
    color: #b45309;
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 0.6rem;
    padding: 0.5rem 0.65rem;
  }

  .rebalancing-empty {
    margin: 0;
    color: #64748b;
    font-size: 0.82rem;
    line-height: 1.5;
    padding: 0.4rem 0 0.2rem;
  }

  .rebalancing-empty--sm {
    font-size: 0.76rem;
    padding: 0;
  }

  .rebalancing-group-list {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .rebalancing-group {
    border: 1px solid #e8eef6;
    border-radius: 0.85rem;
    padding: 0.85rem;
    background: #f8fafc;
  }

  .rebalancing-group__head {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0.45rem;
    align-items: center;
  }

  .rebalancing-group__swatch {
    width: 0.85rem;
    height: 0.85rem;
    border-radius: 999px;
    background: var(--group-color, #2563eb);
    flex-shrink: 0;
  }

  .rebalancing-group__label {
    min-width: 0;
  }

  .rebalancing-colors {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin: 0.7rem 0 0.85rem;
  }

  .rebalancing-color {
    width: 1.05rem;
    height: 1.05rem;
    border-radius: 999px;
    border: 2px solid transparent;
    padding: 0;
    cursor: pointer;
  }

  .rebalancing-color--on {
    border-color: #0f172a;
    box-shadow: 0 0 0 2px #fff;
  }

  .rebalancing-sub {
    margin: 0 0 0.4rem;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #64748b;
  }

  .rebalancing-chip--on {
    background: #eff6ff;
    border-color: #bfdbfe;
    color: #1d4ed8;
  }

  .rebalancing-chip--overlap {
    background: #fffbeb;
    border-color: #fde68a;
    color: #b45309;
  }

  .rebalancing-chip__value {
    font-weight: 500;
    opacity: 0.75;
    font-variant-numeric: tabular-nums;
  }

  .rebalancing-extras {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    margin-bottom: 0.7rem;
  }

  .rebalancing-extra {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) auto;
    gap: 0.4rem;
    align-items: center;
  }

  .rebalancing-add-extra {
    border: 1px dashed #cbd5e1;
    background: #fff;
    color: #334155;
    border-radius: 0.7rem;
    padding: 0.5rem 0.7rem;
    font-size: 0.76rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
  }

  .rebalancing-add-extra:hover {
    background: #f8fafc;
  }

  .rebalancing-group__foot {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    font-size: 0.82rem;
    font-weight: 600;
    color: #334155;
    padding-top: 0.15rem;
  }

  .rebalancing-group__foot strong {
    color: #2563eb;
    font-variant-numeric: tabular-nums;
  }

  .rebalancing-parts {
    list-style: none;
    margin: 0.45rem 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .rebalancing-parts li {
    display: flex;
    justify-content: space-between;
    gap: 0.75rem;
    font-size: 0.72rem;
    color: #64748b;
  }

  .rebalancing-legend {
    list-style: none;
    margin: 0.85rem 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .rebalancing-legend li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    gap: 0.45rem;
    align-items: center;
    font-size: 0.78rem;
    color: #334155;
  }

  .rebalancing-legend__dot {
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 999px;
  }

  .rebalancing-legend__name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }

  .rebalancing-legend__value {
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }

  .rebalancing-legend__pct {
    font-variant-numeric: tabular-nums;
    color: #0f172a;
    min-width: 4.2rem;
    text-align: right;
  }

  .rebalancing-total {
    margin: 0.75rem 0 0;
    font-size: 0.82rem;
    font-weight: 700;
    color: #0f172a;
    text-align: right;
  }

  .summary-card {
    background: #fff;
    border: 1px solid #e8eef6;
    border-radius: 1rem;
    padding: 0.85rem 1rem;
    box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);
  }

  .summary-card--primary {
    background: #2563eb;
    border-color: transparent;
    color: #fff;
  }

  .summary-card--danger .summary-label {
    color: #f87171;
  }

  .summary-label {
    display: block;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: inherit;
    opacity: 0.85;
    margin-bottom: 0.35rem;
  }

  .summary-card:not(.summary-card--primary) .summary-label {
    color: #64748b;
  }

  .summary-value {
    display: block;
    font-size: 0.95rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    word-break: break-word;
  }

  .summary-card--danger .summary-value {
    color: #dc2626;
  }

  .panel,
  .chart-card,
  .category-card {
    background: #fff;
    border: 1px solid #e8eef6;
    border-radius: 0.9rem;
    padding: 1rem;
    box-shadow: none;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
  }

  .panel-heading {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.85rem;
    font-weight: 600;
    color: #334155;
    margin-bottom: 0.75rem;
  }

  .filter-stack {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .filter-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.55rem;
  }

  .chart-title {
    margin: 0 0 0.75rem;
    font-size: clamp(0.78rem, 3.4vw, 0.95rem);
    font-weight: 600;
    color: #475569;
    line-height: 1.35;
    word-break: break-word;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }

  .card-scroll,
  .history-scroll {
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    scrollbar-color: #cbd5e1 transparent;
    padding-right: 0.2rem;
  }

  .card-scroll::-webkit-scrollbar,
  .history-scroll::-webkit-scrollbar {
    width: 4px;
  }

  .card-scroll::-webkit-scrollbar-thumb,
  .history-scroll::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 999px;
  }

  .card-scroll::-webkit-scrollbar-thumb:hover,
  .history-scroll::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
  }

  .card-scroll {
    max-height: min(52vh, 30rem);
    margin-top: 0.65rem;
  }

  .chart-body {
    width: 100%;
    min-width: 0;
    max-height: min(48vh, 26rem);
    overflow: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    scrollbar-color: #cbd5e1 transparent;
    padding-right: 0.2rem;
  }

  .chart-body--donut {
    max-height: none;
    overflow: visible;
  }

  .chart-body--donut :global(canvas) {
    max-height: 260px;
  }

  .alloc-row .chart-title {
    font-size: 0.92rem;
    text-align: center;
  }

  .chart-body::-webkit-scrollbar {
    width: 4px;
    height: 4px;
  }

  .chart-body::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 999px;
  }

  .chart-body::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
  }

  .chart-body :global(> div) {
    width: 100% !important;
    max-width: 100% !important;
    padding-left: 0 !important;
    padding-right: 0 !important;
    box-sizing: border-box;
  }

  .chart-body :global(canvas) {
    max-width: 100%;
    height: auto !important;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.65rem;
    padding: 2rem 1rem;
    text-align: center;
    color: #94a3b8;
    background: #fff;
    border: 1px dashed #dbeafe;
    border-radius: 1rem;
  }

  .empty-state p {
    margin: 0;
    font-size: 0.88rem;
    line-height: 1.5;
  }

  .category-header {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .category-meta {
    flex: 1;
    min-width: 0;
  }

  .category-name-btn {
    all: unset;
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.35rem;
    cursor: pointer;
    font-size: 0.95rem;
    font-weight: 700;
    color: #1e40af;
  }

  .category-desc {
    margin: 0.35rem 0 0;
    font-size: 0.75rem;
    line-height: 1.45;
    color: #94a3b8;
  }

  .category-actions {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    flex-shrink: 0;
  }

  .badge {
    font-size: 0.62rem;
    font-weight: 700;
    padding: 0.15rem 0.45rem;
    border-radius: 999px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .badge--danger {
    background: #fee2e2;
    color: #dc2626;
  }

  .icon-btn {
    border: none;
    border-radius: 0.65rem;
    width: 2rem;
    height: 2rem;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: transform 0.15s, box-shadow 0.15s;
  }

  .icon-btn--primary {
    background: linear-gradient(135deg, #4f8cff, #6ea8ff);
    color: #fff;
  }

  .icon-btn--danger {
    background: #fee2e2;
    color: #dc2626;
  }

  .icon-btn:disabled,
  .history-delete:disabled,
  .history-empty:disabled {
    opacity: 0.65;
    cursor: wait;
    pointer-events: none;
  }

  .btn-spinner {
    width: 1rem;
    height: 1rem;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    display: inline-block;
    animation: spin 0.7s linear infinite;
    flex-shrink: 0;
  }

  .btn-spinner--sm {
    width: 0.85rem;
    height: 0.85rem;
  }

  .category-empty {
    margin: 0.75rem 0 0;
    font-size: 0.82rem;
    color: #94a3b8;
    text-align: center;
    padding: 0.5rem;
  }

  .asset-card {
    margin-top: 0.85rem;
    padding-top: 0.85rem;
    border-top: 1px solid #f1f5f9;
  }

  .asset-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
    margin-bottom: 0.65rem;
  }

  .asset-name {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 600;
    color: #0f172a;
  }

  .asset-desc,
  .asset-depreciation {
    margin: 0.2rem 0 0;
    font-size: 0.72rem;
    color: #94a3b8;
  }

  .asset-value {
    margin: 0;
    font-size: 0.82rem;
    font-weight: 700;
    color: #2563eb;
    white-space: nowrap;
  }

  .asset-status {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 0.75rem;
    align-items: center;
    margin-bottom: 0.65rem;
  }

  .update-chip {
    font-size: 0.65rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    padding: 0.18rem 0.5rem;
    border-radius: 999px;
    background: #ecfdf3;
    color: #15803d;
  }

  .update-chip--stale {
    background: #fff7ed;
    color: #c2410c;
  }

  .update-meta {
    font-size: 0.72rem;
    color: #64748b;
  }

  .history-toggle {
    width: 100%;
    border: 1px solid #e8eef6;
    background: #fff;
    color: #475569;
    border-radius: 0.75rem;
    padding: 0.55rem 0.75rem;
    font-size: 0.8rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: space-between;
    cursor: pointer;
  }

  /* Mobile: jangan biarkan teks bernilai kepotong karena nowrap */
  @media (max-width: 520px) {
    .asset-value {
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
  }

  .history-list {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .history-scroll {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    max-height: 12.5rem;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding-right: 0.2rem;
    scrollbar-width: thin;
    scrollbar-color: #cbd5e1 transparent;
  }

  .history-scroll::-webkit-scrollbar {
    width: 4px;
  }

  .history-scroll::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 999px;
  }

  .history-scroll::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
  }

  .history-item {
    position: relative;
    background: #f8fafc;
    border: 1px solid #eef2f7;
    border-radius: 0.75rem;
    padding: 0.6rem 2.2rem 0.6rem 0.75rem;
  }

  .history-main {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .history-date {
    font-size: 0.78rem;
    font-weight: 600;
    color: #334155;
  }

  .history-amount {
    font-size: 0.82rem;
    font-weight: 700;
    color: #2563eb;
  }

  .history-sub {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 0.75rem;
    margin-top: 0.25rem;
    font-size: 0.72rem;
    color: #94a3b8;
  }

  .history-note {
    font-style: italic;
  }

  .history-delete {
    position: absolute;
    top: 0.45rem;
    right: 0.45rem;
    border: none;
    background: transparent;
    color: #f87171;
    cursor: pointer;
    padding: 0.15rem;
    border-radius: 0.35rem;
  }

  .history-empty,
  .history-add,
  .add-category-btn {
    border: 1px dashed #cbd5e1;
    background: #f8fafc;
    color: #64748b;
    border-radius: 0.75rem;
    padding: 0.65rem;
    font-size: 0.82rem;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    width: 100%;
    transition: background 0.15s, border-color 0.15s, color 0.15s;
  }

  .history-more-hint {
    margin: 0.45rem 0 0;
    padding: 0.35rem 0.5rem;
    border-radius: 0.55rem;
    background: #f8fafc;
    border: 1px solid #e8eef6;
    color: #94a3b8;
    font-size: 0.65rem;
    line-height: 1.4;
    text-align: center;
  }

  .history-empty {
    color: #dc2626;
    border-color: #fecaca;
    background: #fff5f5;
  }

  .history-add:hover,
  .add-category-btn:hover {
    background: #eff6ff;
    border-color: #93c5fd;
    color: #2563eb;
  }

  .add-category-btn {
    margin-top: 0.25rem;
    border-style: solid;
    background: linear-gradient(135deg, #4f8cff, #6ea8ff);
    border-color: transparent;
    color: #fff;
    font-weight: 600;
    box-shadow: 0 6px 20px rgba(79, 140, 255, 0.25);
  }

  .fab-root {
    display: none;
  }

  .floating-nav {
    position: fixed;
    left: 50%;
    bottom: 1rem;
    transform: translateX(-50%);
    width: calc(100% - 1.5rem);
    max-width: 400px;
    z-index: 50;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.65rem;
    pointer-events: none;
  }

  .floating-nav > * {
    pointer-events: auto;
  }

  .app-menu-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.25);
    backdrop-filter: blur(2px);
    z-index: 40;
  }

  .app-menu-sheet {
    width: 100%;
    background: rgba(255, 255, 255, 0.92);
    backdrop-filter: blur(16px);
    border: 1px solid rgba(255, 255, 255, 0.8);
    border-radius: 1.25rem;
    padding: 1rem;
    box-shadow: 0 12px 40px rgba(15, 23, 42, 0.15);
    animation: sheetUp 0.22s ease-out;
  }

  @keyframes sheetUp {
    from { opacity: 0; transform: translateY(12px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .app-menu-label {
    margin: 0 0 0.75rem;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #94a3b8;
    text-align: center;
  }

  .app-menu-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(72px, 1fr));
    gap: 0.5rem;
  }

  .app-menu-item {
    border: none;
    background: transparent;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem;
    cursor: pointer;
    font-size: 0.68rem;
    font-weight: 600;
    color: #64748b;
    border-radius: 0.75rem;
    transition: background 0.15s;
  }

  .app-menu-item:hover,
  .app-menu-item--active {
    background: #f1f5f9;
    color: #1e40af;
  }

  .app-menu-icon {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.85rem;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
  }

  .app-menu-icon--blue { background: linear-gradient(135deg, #4f8cff, #2563eb); }
  .app-menu-icon--violet { background: linear-gradient(135deg, #8b5cf6, #6366f1); }
  .app-menu-icon--indigo { background: linear-gradient(135deg, #6366f1, #4338ca); }
  .app-menu-icon--green { background: linear-gradient(135deg, #22c55e, #16a34a); }
  .app-menu-icon--amber { background: linear-gradient(135deg, #f59e0b, #d97706); }

  .floating-dock {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.35rem;
    padding: 0.45rem;
    background: rgba(255, 255, 255, 0.88);
    backdrop-filter: blur(16px);
    border: 1px solid rgba(255, 255, 255, 0.9);
    border-radius: 999px;
    box-shadow: 0 8px 32px rgba(15, 23, 42, 0.12), 0 2px 8px rgba(79, 140, 255, 0.08);
  }

  .dock-btn {
    flex: 1;
    border: none;
    background: transparent;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.15rem;
    padding: 0.4rem 0.25rem;
    border-radius: 999px;
    cursor: pointer;
    font-size: 0.65rem;
    font-weight: 600;
    color: #94a3b8;
    transition: background 0.15s, color 0.15s;
  }

  .dock-btn--active {
    background: #eff6ff;
    color: #2563eb;
  }

  .dock-menu-btn {
    width: 3.25rem;
    height: 3.25rem;
    border: none;
    border-radius: 50%;
    background: linear-gradient(135deg, #4f8cff 0%, #2563eb 100%);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 6px 20px rgba(79, 140, 255, 0.4);
    flex-shrink: 0;
    transition: transform 0.2s, box-shadow 0.2s;
  }

  .dock-menu-btn--open {
    transform: rotate(90deg);
    background: linear-gradient(135deg, #64748b, #475569);
    box-shadow: 0 6px 20px rgba(71, 85, 105, 0.35);
  }

  .btn-primary {
    background: linear-gradient(90deg, var(--color-primary) 0%, var(--color-secondary) 100%);
    color: var(--color-header-text);
    border: none;
    border-radius: 0.75rem;
    font-size: 0.95rem;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 2px 12px var(--color-btn-shadow, rgba(79, 140, 255, 0.12));
    transition: background 0.2s, transform 0.2s;
    display: flex;
    align-items: center;
    gap: 0.5em;
    padding: 0.65em 1em;
    width: 100%;
    justify-content: center;
    box-sizing: border-box;
  }

  .btn-primary:hover {
    background: linear-gradient(90deg, var(--color-secondary) 0%, var(--color-primary) 100%);
    transform: translateY(-1px);
  }

  .modal-add-category,
  .modal-add-asset-history {
    width: 100%;
    max-width: 350px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
  }

  .modal-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: #2563eb;
    margin-bottom: 0.5rem;
    text-align: center;
    letter-spacing: -0.01em;
  }

  .modal-form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    margin-top: 0.5rem;
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .form-group label {
    font-size: 0.75rem;
    font-weight: 600;
    color: #2563eb;
    margin-bottom: 0.3rem;
  }

  .input {
    padding: 0.65rem 0.85rem;
    border: 1.5px solid #e5e7eb;
    border-radius: 0.75rem;
    font-size: 0.9rem;
    background: #f8fafc;
    transition: border 0.18s, background 0.18s;
    outline: none;
    width: 100%;
    box-sizing: border-box;
  }

  .input:focus {
    border-color: #4f8cff;
    background: #fff;
  }

  .btn-block {
    width: 100%;
    padding: 0.7rem 0;
    border-radius: 0.75rem;
    font-size: 0.95rem;
    font-weight: 600;
    background: linear-gradient(90deg, #38c6ff 0%, #4f8cff 100%);
    color: #fff;
    border: none;
    cursor: pointer;
    transition: background 0.18s;
    margin-top: 0.2rem;
  }

  .btn-block:hover,
  .btn-block:focus {
    background: linear-gradient(90deg, #2563eb 0%, #4f8cff 100%);
  }

  .loading-container {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 0.75rem;
    height: 60vh;
  }

  .loading-spinner {
    width: 2rem;
    height: 2rem;
    border: 3px solid #dbeafe;
    border-top-color: #4f8cff;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .loading-title {
    font-size: 0.95rem;
    font-weight: 600;
    color: #64748b;
    margin: 0;
    text-align: center;
  }

  @media (min-width: 900px) {
    .dashboard-shell {
      gap: 1.35rem;
    }

    .floating-nav {
      display: none;
    }

    .view-header {
      flex-direction: row;
      justify-content: space-between;
      align-items: flex-end;
      padding-bottom: 0.25rem;
    }

    .view-title {
      font-size: 1.7rem;
    }

    .view-header__actions {
      width: auto;
    }

    .input-compact {
      width: auto;
      min-width: 220px;
    }

    .summary-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
    }

    .compounding-grid {
      display: grid;
      grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
      gap: 1rem;
      align-items: start;
    }

    .rebalancing-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(280px, 400px);
      gap: 1rem;
      align-items: start;
    }

    .rebalancing-chart-card {
      position: sticky;
      top: 1rem;
    }

    .compounding-left-stack {
      min-width: 0;
    }

    .compounding-form-grid {
      grid-template-columns: 1fr;
    }

    .compounding-source-row {
      grid-template-columns: minmax(0, 1fr) auto;
    }

    .compounding-summary-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.85rem;
    }

    .summary-card {
      padding: 1.15rem 1.25rem;
    }

    .summary-value {
      font-size: 1.25rem;
    }

    .panel {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 1rem;
      align-items: center;
    }

    .panel-heading {
      margin-bottom: 0;
      white-space: nowrap;
    }

    .filter-stack {
      display: grid;
      grid-template-columns: minmax(220px, 1.4fr) minmax(280px, 1fr);
      gap: 0.75rem;
    }

    .chart-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }

    .alloc-row {
      grid-column: 1 / -1;
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .chart-card--wide {
      grid-column: 1 / -1;
    }

    .chart-body {
      max-height: none;
    }

    .data-split {
      grid-template-columns: minmax(280px, 360px) minmax(0, 1fr);
      gap: 1.15rem;
      align-items: stretch;
      height: calc(100vh - 8.5rem);
      min-height: 24rem;
    }

    .category-pane {
      position: sticky;
      top: 1.25rem;
      background: #fff;
      border: 1px solid #e8eef6;
      border-radius: 1rem;
      padding: 0.65rem;
      height: 100%;
      max-height: none;
      overflow: auto;
    }

    .category-item {
      width: 100%;
      border: none;
      background: transparent;
      color: #475569;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.15rem;
      padding: 0.7rem 0.8rem;
      border-radius: 0.8rem;
      cursor: pointer;
      text-align: left;
    }

    .category-item:hover {
      background: #f8fafc;
    }

    .category-item--active {
      background: #eff6ff;
      color: #1d4ed8;
    }

    .category-item__row {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      width: 100%;
    }

    .category-item__name {
      font-size: 0.86rem;
      font-weight: 600;
    }

    .category-item__total {
      font-size: 0.75rem;
      color: #64748b;
    }

    .category-item--active .category-item__total {
      color: #3b82f6;
    }

    .asset-pane {
      height: 100%;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    .asset-pane .category-card {
      margin: 0;
      display: flex;
      flex-direction: column;
      min-height: 0;
      height: 100%;
      overflow: hidden;
    }

    .asset-pane .category-header {
      flex-shrink: 0;
      background: #fff;
      z-index: 3;
      padding-bottom: 0.55rem;
    }

    .fab-root {
      display: flex;
      position: fixed;
      right: 2rem;
      bottom: 2rem;
      z-index: 60;
      flex-direction: column;
      align-items: flex-end;
      gap: 0.7rem;
    }

    .fab-menu {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 0.55rem;
    }

    .fab-action {
      border: none;
      background: #fff;
      color: #0f172a;
      display: flex;
      align-items: center;
      gap: 0.7rem;
      padding: 0.45rem 0.45rem 0.45rem 0.9rem;
      border-radius: 999px;
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 600;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
      border: 1px solid #e8eef6;
    }

    .fab-action__icon {
      width: 2.1rem;
      height: 2.1rem;
      border-radius: 50%;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .fab-action__icon--green {
      background: #16a34a;
    }

    .fab-action__icon--blue {
      background: #2563eb;
    }

    .fab-main {
      width: 3.4rem;
      height: 3.4rem;
      border: none;
      border-radius: 50%;
      background: linear-gradient(135deg, #4f8cff, #2563eb);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 10px 28px rgba(37, 99, 235, 0.35);
    }

    .fab-main--open {
      background: #475569;
      box-shadow: 0 10px 28px rgba(71, 85, 105, 0.35);
    }

    .category-card {
      padding: 1.15rem;
    }

    .card-scroll {
      flex: 1 1 auto;
      min-height: 0;
      max-height: none;
      overflow: auto;
      margin-top: 0.35rem;
    }

    .asset-card {
      background: #f8fafc;
      border: 1px solid #eef2f7;
      border-radius: 0.85rem;
      padding: 0.9rem 1rem;
      margin-top: 0.75rem;
    }

    .asset-card:first-child {
      margin-top: 0.85rem;
    }

    .asset-header {
      align-items: center;
      position: sticky;
      top: 0;
      z-index: 2;
      background: #f8fafc;
      padding: 0.35rem 0 0.45rem;
      margin-bottom: 0.45rem;
    }

    .asset-value {
      font-size: 0.95rem;
    }

    .add-category-btn {
      display: none;
    }
  }

  @media (min-width: 1280px) {
    .data-split {
      grid-template-columns: 360px minmax(0, 1fr);
    }
  }
</style>
