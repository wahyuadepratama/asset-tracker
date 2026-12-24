<script lang="ts">
  import '../global.css';
  import '$lib/styles/dashboard.css';

  // Screenshot dashboard asli dengan data contoh. Ambil ulang kalau tampilan dashboard berubah.
  import dashboardDesktop from '$lib/assets/landing/dashboard-desktop.webp';
  import dashboardMobile from '$lib/assets/landing/dashboard-mobile.webp';
  import queue from '$lib/assets/landing/queue.webp';
  import record from '$lib/assets/landing/record.webp';
  import growth from '$lib/assets/landing/growth-mobile.webp';
  import simulationDesktop from '$lib/assets/landing/simulation-desktop.webp';
  import simulationMobile from '$lib/assets/landing/simulation-mobile.webp';
  import mix from '$lib/assets/landing/mix.webp';

  /** Mencegah gambar desktop ikut terunduh di HP. */
  const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

  let scrollY = 0;

  const details = [
    {
      term: 'Kategori buatan sendiri',
      text: 'Susun sesuai kebutuhan, termasuk memisahkan aset pribadi dari aset usaha.',
    },
    {
      term: 'Hutang',
      text: 'KPR, cicilan, dan kartu kredit dikurangkan dari net worth.',
    },
    {
      term: 'Mata uang asing',
      text: 'Kurs bisa disinkronkan dari data publik atau Anda isi sendiri.',
    },
    {
      term: 'Depresiasi',
      text: 'Beri persentase per bulan untuk kendaraan atau elektronik. Saat mencatat, nilainya sudah dikurangi.',
    },
    {
      term: 'Jumlah unit',
      text: 'Simpan gram emas, lot saham, atau jumlah koin bersama nilainya.',
    },
  ];
</script>

<svelte:head>
  <title>Asset Tracker - Smart Asset Tracking</title>
  <meta name="description" content="Asset Tracker: solusi gratis dan modern untuk melacak semua aset pribadi sampai bisnis kecil dengan efisien. Monitoring pertumbuhan aset kamu dengan mudah.">
  <meta name="keywords" content="Asset Tracker, Aset, Pribadi, Bisnis, UMKM, Efisien, Modern, Gratis, Solusi, Monitoring, Pertumbuhan, Aset">
  <meta name="author" content="Asset Tracker">
  <meta name="robots" content="index, follow">
  <meta name="googlebot" content="index, follow">
  <meta name="google" content="notranslate">

  <meta property="og:title" content="Asset Tracker - Smart Asset Tracking">
  <meta property="og:url" content="https://tracker.ajakan.me">
  <meta property="og:description" content="Asset Tracker adalah solusi gratis dan modern untuk melacak semua aset kamu, pribadi maupun bisnis kecil - menengah dengan efisien. Monitoring pertumbuhan aset kamu dengan mudah.">
  <meta property="og:image" content="https://ajakan.me/admin-theme/dist/img/ajakan.png">
  <meta property="og:site_name" content="Asset Tracker">
  <meta property="og:type" content="website">
</svelte:head>

<svelte:window bind:scrollY />

<div class="landing" lang="id">
  <header class="top" class:top--scrolled={scrollY > 8}>
    <div class="shell top__inner">
      <a href="/" class="brand">
        <span class="brand__mark" aria-hidden="true">AT</span>
        Asset Tracker
      </a>
      <nav class="top__nav" aria-label="Akun">
        <a href="/login" class="btn btn--text">Masuk</a>
        <a href="/register" class="btn btn--primary">Daftar</a>
      </nav>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="shell hero__grid">
        <div class="hero__copy">
          <h1>Semua aset dan hutang Anda dalam satu angka</h1>
          <p>
            Catat nilai tabungan, emas, saham, properti, dan hutang sekali sebulan. Asset Tracker menghitung
            net worth dan menyimpan riwayatnya, untuk pribadi maupun UMKM.
          </p>
          <div class="actions">
            <a href="/register" class="btn btn--primary btn--lg">Buat akun gratis</a>
            <a href="/login" class="btn btn--outline btn--lg">Sudah punya akun?</a>
          </div>
        </div>

        <div class="stage">
          <picture>
            <source media="(max-width: 719px)" srcset={EMPTY} />
            <img
              class="stage__desktop"
              src={dashboardDesktop}
              width="2560"
              height="1600"
              alt="Dashboard di desktop: net worth Rp581.550.000, naik 2% dari bulan lalu, dengan daftar aset per kategori."
            />
          </picture>
          <img
            class="stage__phone"
            src={dashboardMobile}
            width="780"
            height="1280"
            fetchpriority="high"
            alt="Dashboard yang sama di layar HP."
          />
        </div>
      </div>
    </section>

    <section class="shell features">
      <h2>Dari catatan bulanan sampai rencana investasi</h2>
      <p class="features__note">Semua tampilan di halaman ini memakai data contoh.</p>

      <div class="bento">
        <article class="tile tile--blue tile--wide">
          <div class="tile__text">
            <h3>Catat nilainya sekali sebulan</h3>
            <p>
              Dashboard menunjukkan aset yang belum diupdate bulan ini. Tekan Update semua, lalu isi nilainya
              satu per satu.
            </p>
          </div>
          <div class="phones">
            <img
              src={queue}
              width="780"
              height="1520"
              loading="lazy"
              alt="Pengingat di dashboard: 3 aset belum diupdate bulan ini, dengan tombol Update semua."
            />
            <img
              src={record}
              width="780"
              height="1520"
              loading="lazy"
              alt="Form Catat nilai aset dengan isian nilai sekarang, bulan, tahun, dan jumlah unit."
            />
          </div>
        </article>

        <article class="tile tile--violet">
          <div class="tile__text">
            <h3>Lihat pertumbuhannya</h3>
            <p>Per bulan atau per tahun, untuk semua kategori atau satu kategori saja.</p>
          </div>
          <img
            class="card"
            style="--w: 358; --h: 506"
            src={growth}
            width="716"
            height="1012"
            loading="lazy"
            alt="Grafik nilai kategori Saham &amp; Reksa Dana selama 12 bulan terakhir."
          />
        </article>

        <article class="tile tile--teal">
          <div class="tile__text">
            <h3>Cek komposisi portofolio</h3>
            <p>Kelompokkan kategori dengan label sendiri, misalnya Berkembang dan Pengaman.</p>
          </div>
          <img
            class="card"
            style="--w: 358; --h: 399"
            src={mix}
            width="716"
            height="798"
            loading="lazy"
            alt="Donut Alokasi saat ini: Berkembang 44,7% dan Pengaman 55,3%."
          />
        </article>

        <article class="tile tile--indigo tile--wide">
          <div class="tile__text">
            <h3>Hitung hasil investasi rutin</h3>
            <p>Simulasi memisahkan uang yang Anda setor dari bunga yang terkumpul.</p>
          </div>
          <picture>
            <source media="(min-width: 720px)" srcset={simulationDesktop} width="1316" height="1002" />
            <img
              class="card card--simulation"
              src={simulationMobile}
              width="716"
              height="1002"
              loading="lazy"
              alt="Hasil simulasi compounding 10 tahun: nilai akhir, total setoran, bunga terkumpul, dan grafiknya."
            />
          </picture>
        </article>
      </div>
    </section>

    <section class="shell more">
      <h2>Yang juga bisa dicatat</h2>
      <dl>
        {#each details as item}
          <div>
            <dt>{item.term}</dt>
            <dd>{item.text}</dd>
          </div>
        {/each}
      </dl>
    </section>

    <section class="shell">
      <div class="closing">
        <div>
          <h2>Mulai dari satu aset dulu</h2>
          <p>Daftar gratis dengan email dan password. Aset lainnya bisa ditambah kapan saja.</p>
        </div>
        <div class="actions">
          <a href="/register" class="btn btn--white btn--lg">Buat akun gratis</a>
          <a href="/login" class="btn btn--on-blue btn--lg">Masuk</a>
        </div>
      </div>
    </section>
  </main>

  <footer class="foot">
    <div class="shell foot__inner">
      <span class="foot__brand">Asset Tracker</span>
      <span>&copy; {new Date().getFullYear()} Asset Tracker. Hak cipta dilindungi.</span>
    </div>
  </footer>
</div>

<style>
  :global(body:has(.landing)) {
    margin: 0;
    background: #fff;
  }

  .landing {
    --blue: #2563eb;
    --shadow-blue: 37, 56, 120;

    color: var(--ui-text);
    font-family: var(--ui-font);
    font-size: 1rem;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
  }

  .shell {
    box-sizing: border-box;
    width: 100%;
    max-width: 76rem;
    margin-inline: auto;
    padding-inline: 1rem;
  }

  h1,
  h2,
  h3,
  p,
  dl,
  dd {
    margin: 0;
  }

  h1,
  h2,
  h3 {
    font-weight: 750;
    text-wrap: balance;
  }

  h2 {
    font-size: clamp(1.75rem, 1.3rem + 1.8vw, 2.5rem);
    line-height: 1.15;
    letter-spacing: -0.03em;
  }

  p {
    color: var(--ui-text-2);
    text-wrap: pretty;
  }

  img {
    display: block;
    width: 100%;
    height: auto;
  }

  a {
    text-decoration: none;
  }

  a:focus-visible {
    outline: 3px solid #93b4ff;
    outline-offset: 2px;
  }

  /* ---------- Tombol ---------- */
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-height: 2.75rem;
    padding-inline: clamp(0.75rem, 3.6vw, 1.25rem);
    border: 1px solid transparent;
    border-radius: 999px;
    font-size: 0.9375rem;
    font-weight: 650;
    white-space: nowrap;
    transition: background-color 0.15s, border-color 0.15s, box-shadow 0.15s;
  }

  .btn--lg {
    min-height: 3.25rem;
    padding-inline: 1.625rem;
    font-size: 1rem;
  }

  .btn--primary {
    background: var(--blue);
    color: #fff;
    box-shadow: 0 6px 18px rgba(37, 99, 235, 0.28);
  }
  .btn--primary:hover {
    background: #1d4ed8;
    box-shadow: 0 8px 24px rgba(37, 99, 235, 0.38);
  }

  .btn--text {
    color: #334155;
  }
  .btn--text:hover {
    background: rgba(37, 99, 235, 0.08);
  }

  .btn--outline {
    background: rgba(255, 255, 255, 0.75);
    border-color: #b9cdfb;
    color: #1d4ed8;
  }
  .btn--outline:hover {
    background: #fff;
    border-color: #7fa4f8;
  }

  .btn--white {
    background: #fff;
    color: #1d4ed8;
  }
  .btn--white:hover {
    background: #eaf1ff;
  }

  .btn--on-blue {
    border-color: rgba(255, 255, 255, 0.5);
    color: #fff;
  }
  .btn--on-blue:hover {
    background: rgba(255, 255, 255, 0.14);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  /* ---------- Header ---------- */
  .top {
    position: sticky;
    top: 0;
    z-index: 10;
    transition: background-color 0.2s;
  }

  .top--scrolled {
    background: rgba(248, 250, 255, 0.86);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
  }

  .top__inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding-block: 0.75rem;
  }

  .top__nav {
    display: flex;
    gap: 0.25rem;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.625rem;
    min-height: 2.75rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    white-space: nowrap;
    color: inherit;
  }

  .brand__mark {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.7rem;
    background: linear-gradient(140deg, #4a86ff, #2456e0);
    box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
    color: #fff;
    font-size: 0.8125rem;
    font-weight: 750;
    letter-spacing: 0;
  }

  @media (max-width: 359px) {
    .top__nav { gap: 0; }
    .top__nav .btn { padding-inline: 0.625rem; font-size: 0.875rem; }
    .brand { gap: 0.5rem; }
    .brand__mark { width: 2rem; height: 2rem; }
  }

  /* ---------- Hero ---------- */
  .hero {
    overflow: hidden;
    /* Warna ditarik ke belakang header supaya tidak ada garis potong */
    margin-top: -4.25rem;
    padding-top: 4.25rem;
    background:
      radial-gradient(60rem 38rem at 78% 18%, rgba(96, 150, 255, 0.42), transparent 70%),
      radial-gradient(46rem 34rem at 104% 78%, rgba(139, 92, 246, 0.34), transparent 70%),
      radial-gradient(40rem 26rem at 46% 108%, rgba(45, 200, 190, 0.2), transparent 70%),
      #f3f7ff;
  }

  .hero__grid {
    display: grid;
    gap: 2.75rem;
    padding-top: 2.5rem;
  }

  .hero__copy {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    max-width: 36rem;
  }

  h1 {
    font-size: clamp(2.375rem, 1.5rem + 3.6vw, 3.875rem);
    line-height: 1.06;
    letter-spacing: -0.04em;
  }

  .hero__copy p {
    font-size: 1.0625rem;
  }

  .hero__copy .actions {
    margin-top: 0.5rem;
  }

  /* Di HP hanya bagian atas dashboard yang terlihat, sisanya terpotong tepi hero */
  .stage {
    height: 26rem;
  }

  .stage__desktop {
    display: none;
  }

  .stage__phone {
    box-sizing: border-box;
    max-width: 23rem;
    margin-inline: auto;
    border: 6px solid #fff;
    border-radius: 2rem;
    box-shadow: 0 24px 60px rgba(var(--shadow-blue), 0.24);
  }

  /* ---------- Fitur ---------- */
  .features {
    padding-block: 4.5rem 0;
  }

  .features h2 {
    max-width: 20ch;
  }

  .features__note {
    margin-top: 0.75rem;
  }

  .bento {
    display: grid;
    gap: 1rem;
    margin-top: 2rem;
  }

  .tile {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 1.75rem;
    min-width: 0;
    padding: 1.5rem 1.25rem 1.25rem;
    border-radius: 1.75rem;
    overflow: hidden;
  }

  .tile--blue { background: linear-gradient(160deg, #e3edff, #c9dcff); }
  .tile--violet { background: linear-gradient(160deg, #f1ebff, #ddd0ff); }
  .tile--teal { background: linear-gradient(160deg, #e0f8f2, #bfeee1); }
  .tile--indigo { background: linear-gradient(160deg, #e6ecff, #d3d6ff); }

  .tile__text {
    max-width: 30rem;
  }

  .tile h3 {
    font-size: 1.5rem;
    line-height: 1.2;
    letter-spacing: -0.025em;
  }

  .tile p {
    margin-top: 0.5rem;
    color: #3b4a61;
  }

  /* --w/--h: ukuran asli kartu, supaya sudutnya pas dengan radius kartu di screenshot */
  .card {
    max-width: 24rem;
    margin-inline: auto;
    border-radius: calc(1700% / var(--w)) / calc(1700% / var(--h));
    box-shadow: 0 18px 40px rgba(var(--shadow-blue), 0.16);
  }

  .card--simulation {
    --w: 358;
    --h: 501;
  }

  .phones {
    display: flex;
    justify-content: center;
    gap: 1rem;
    flex: 1 1 25rem;
    height: 25rem;
    margin-bottom: -1.25rem;
  }

  .phones img {
    box-sizing: border-box;
    align-self: flex-start;
    max-width: 19rem;
    border: 5px solid #fff;
    border-radius: 1.75rem;
    box-shadow: 0 18px 40px rgba(var(--shadow-blue), 0.18);
  }

  .phones img:last-child {
    display: none;
  }

  /* ---------- Detail ---------- */
  .more {
    padding-block: 4.5rem;
  }

  .more dl {
    display: grid;
    gap: 1.5rem;
    margin-top: 1.75rem;
  }

  .more dt {
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .more dd {
    margin-top: 0.25rem;
    color: var(--ui-text-2);
  }

  /* ---------- Penutup ---------- */
  .closing {
    display: grid;
    gap: 1.75rem;
    padding: 2.25rem 1.5rem;
    border-radius: 1.75rem;
    background:
      radial-gradient(30rem 20rem at 100% 0%, rgba(124, 58, 237, 0.55), transparent 70%),
      #2459e0;
    color: #fff;
  }

  .closing p {
    margin-top: 0.75rem;
    max-width: 30rem;
    color: #e3ebff;
  }

  .foot {
    margin-top: 4.5rem;
    background: #0f172a;
    color: #a9b5c7;
    font-size: 0.875rem;
  }

  .foot__inner {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.25rem 1.5rem;
    padding-block: 1.5rem;
  }

  .foot__brand {
    font-weight: 650;
    color: #fff;
  }

  @media (min-width: 720px) {
    .shell {
      padding-inline: 2rem;
    }

    .hero__grid {
      padding-top: 4rem;
    }

    .stage {
      position: relative;
      height: 30rem;
    }

    .stage__desktop {
      display: block;
      box-sizing: border-box;
      width: 60rem;
      max-width: none;
      margin-left: 5rem;
      border: 6px solid #fff;
      border-radius: 1.5rem;
      box-shadow: 0 30px 80px rgba(var(--shadow-blue), 0.22);
    }

    .stage__phone {
      position: absolute;
      left: 0;
      top: 8.5rem;
      width: 15rem;
      box-shadow: 0 24px 60px rgba(var(--shadow-blue), 0.32);
    }

    .bento {
      grid-template-columns: repeat(12, minmax(0, 1fr));
      gap: 1.25rem;
    }

    .tile {
      grid-column: span 6;
      padding: 2rem 2rem 2rem;
    }

    .tile--wide {
      grid-column: span 12;
    }

    .phones {
      gap: 1.5rem;
      flex-basis: 29rem;
      height: 29rem;
      margin-bottom: -2rem;
    }

    .phones img {
      width: calc(50% - 0.75rem);
    }

    .phones img:last-child {
      display: block;
      margin-top: 3rem;
    }

    .card--simulation {
      --w: 658;
      --h: 501;
      max-width: 41rem;
    }

    .more dl {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 2rem 2.5rem;
    }

    .closing {
      padding: 3rem;
    }
  }

  @media (min-width: 1024px) {
    .hero__grid {
      grid-template-columns: minmax(0, 30rem) minmax(0, 1fr);
      align-items: center;
      gap: 3.5rem;
      padding-top: 3.5rem;
    }

    .hero__copy {
      padding-bottom: 3.5rem;
    }

    .stage {
      height: 36.125rem;
    }

    .stage__desktop {
      width: 64rem;
      margin-left: 6rem;
    }

    .stage__phone {
      top: 11.25rem;
      width: 17.5rem;
    }

    .features {
      padding-top: 6.5rem;
    }

    .bento {
      margin-top: 2.5rem;
    }

    .tile {
      grid-column: span 5;
    }

    .tile--wide {
      grid-column: span 7;
    }

    .more {
      display: grid;
      grid-template-columns: 1fr 2fr;
      gap: 3rem;
      padding-block: 6.5rem;
    }

    .more dl {
      margin-top: 0.375rem;
    }

    .closing {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      padding: 4rem 3.5rem;
    }

    .foot {
      margin-top: 6.5rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .btn,
    .top {
      transition: none;
    }
  }
</style>
