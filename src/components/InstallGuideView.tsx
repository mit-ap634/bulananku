"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Rocket,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n";

const DEPLOY_URL =
  "https://deploy.workers.cloudflare.com/?url=https://github.com/pertamaks/bulananku";
const REPO_URL = "https://github.com/pertamaks/bulananku";

const SYNC_WORKFLOW_YML = `name: Sync Update from Bulananku

on:
  workflow_dispatch:

permissions:
  contents: write

jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Sync from upstream
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git remote add upstream https://github.com/pertamaks/bulananku.git
          git fetch upstream main
          git merge upstream/main --allow-unrelated-histories -X theirs --no-commit || true
          git checkout HEAD -- wrangler.jsonc || true
          git checkout HEAD -- .github/workflows || true
          git commit -m "chore: sync update from pertamaks/bulananku" || echo "Already up to date"
          git push origin HEAD`;

const SCHEMA_SQL = `CREATE TABLE "MonthlyPeriod" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "monthYear" TEXT NOT NULL,
    "totalNetIncome" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "IncomeItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" REAL NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL DEFAULT 'INCOME',
    "deductionType" TEXT NOT NULL DEFAULT 'FIXED',
    "percentageValue" REAL,
    "targetIncomeId" TEXT,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "IncomeItem_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "MonthlyPeriod" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "BudgetAllocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "allocationType" TEXT NOT NULL,
    "percentageValue" REAL,
    "allocatedAmount" REAL NOT NULL DEFAULT 0,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "BudgetAllocation_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "MonthlyPeriod" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "InternalLoan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceName" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "totalAmount" REAL NOT NULL,
    "termMonths" INTEGER NOT NULL,
    "paidMonths" INTEGER NOT NULL DEFAULT 0,
    "monthlyInstallment" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'BELUM_LUNAS',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "LoanPaymentHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "loanId" TEXT NOT NULL,
    "installmentNumber" INTEGER NOT NULL,
    "amount" REAL NOT NULL,
    "periodMonthYear" TEXT,
    "paidAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    CONSTRAINT "LoanPaymentHistory_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "InternalLoan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "MonthlyTodo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodId" TEXT NOT NULL,
    "taskName" TEXT NOT NULL,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "MonthlyTodo_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "MonthlyPeriod" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "TodoTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "MonthlyPeriod_monthYear_key" ON "MonthlyPeriod"("monthYear");`;

export function InstallGuideView() {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [copied, setCopied] = useState(false);
  const [copiedSync, setCopiedSync] = useState(false);

  async function handleCopySync() {
    try {
      await navigator.clipboard.writeText(SYNC_WORKFLOW_YML);
      setCopiedSync(true);
      setTimeout(() => setCopiedSync(false), 2000);
    } catch {
      // ignore
    }
  }

  async function handleCopySql() {
    try {
      await navigator.clipboard.writeText(SCHEMA_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  }

  return (
    <div className="space-y-5">
      {/* Intro */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Rocket className="size-4 text-primary" />
            <CardTitle className="text-base font-semibold">
              {isEn ? "Host Your Own Bulananku (Free)" : "Punya Aplikasi Bulananku Sendiri (Gratis)"}
            </CardTitle>
          </div>
          <CardDescription>
            {isEn
              ? "Deploy your own private Bulananku instance on Cloudflare Workers & D1 in ~5 minutes—no coding required."
              : "Kamu bisa memasang aplikasi Bulananku di akunmu sendiri agar semua data keuangan tersimpan pribadi dan terpisah. Tidak perlu keahlian coding—cukup ikuti langkah di bawah ini (sekitar 5 menit)."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button asChild>
            <a href={DEPLOY_URL} target="_blank" rel="noopener noreferrer">
              <Rocket className="size-4" />
              Deploy to Cloudflare
              <ExternalLink className="size-3.5" />
            </a>
          </Button>
          <Button variant="outline" asChild>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              {isEn ? "View Code on GitHub" : "Lihat Kode di GitHub"}
              <ExternalLink className="size-3.5" />
            </a>
          </Button>
          <p className="w-full text-[11px] text-muted-foreground leading-relaxed pt-2 border-t border-border/60">
            {isEn
              ? "Privacy & Disclaimer: By installing or using Bulananku, you acknowledge that all financial data is stored exclusively in your own Cloudflare D1 database (or locally in your browser in demo mode). The developer has no access to your data and assumes no liability for financial decisions or data loss."
              : "Privasi & Disclaimer: Dengan meng-install atau menggunakan Bulananku, Anda memahami bahwa seluruh data keuangan disimpan sepenuhnya di database Cloudflare D1 milik Anda sendiri (atau di browser Anda pada mode demo). Pengembang tidak memiliki akses ke data Anda dan tidak bertanggung jawab atas keputusan keuangan maupun kehilangan data."}
          </p>
        </CardContent>
      </Card>

      {/* Steps Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Step 0: Persiapan */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserPlus className="size-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              {isEn ? "Preparation: 2 Free Accounts" : "Persiapan: Siapkan 2 Akun Gratis"}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-muted-foreground leading-relaxed">
          {isEn ? (
            <>
              <p>Before starting, make sure you have these 2 free accounts:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="text-foreground">GitHub Account</strong> (sign up at{" "}
                  <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="underline text-foreground">github.com</a>) — to store your own copy of the app.
                </li>
                <li>
                  <strong className="text-foreground">Cloudflare Account</strong> (sign up at{" "}
                  <a href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noopener noreferrer" className="underline text-foreground">dash.cloudflare.com</a>) — where your app and database run for free.
                </li>
              </ul>
              <div className="mt-2 rounded-md border border-border bg-secondary/40 p-2.5 space-y-1">
                <p className="font-medium text-foreground">Important: Connect GitHub in Cloudflare First</p>
                <p>
                  Before clicking <strong className="text-foreground">Deploy to Cloudflare</strong>, make sure your Cloudflare account is already connected to GitHub (via <strong className="text-foreground">Workers &amp; Pages → Create → Connect to Git</strong>) so the 1-click deploy flow runs smoothly.
                </p>
              </div>
            </>
          ) : (
            <>
              <p>Sebelum mulai, pastikan kamu sudah punya 2 akun gratis berikut:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="text-foreground">Akun GitHub</strong> (daftar di{" "}
                  <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="underline text-foreground">github.com</a>) — untuk menyimpan salinan aplikasi milikmu.
                </li>
                <li>
                  <strong className="text-foreground">Akun Cloudflare</strong> (daftar di{" "}
                  <a href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noopener noreferrer" className="underline text-foreground">dash.cloudflare.com</a>) — tempat aplikasi dan database berjalan gratis.
                </li>
              </ul>
              <div className="mt-2 rounded-md border border-border bg-secondary/40 p-2.5 space-y-1">
                <p className="font-medium text-foreground">Penting: Hubungkan GitHub di Cloudflare Terlebih Dahulu</p>
                <p>
                  Sebelum klik <strong className="text-foreground">Deploy to Cloudflare</strong>, pastikan akun Cloudflare kamu sudah terhubung ke GitHub (lewat menu <strong className="text-foreground">Workers &amp; Pages → Create → Connect to Git</strong>) agar alur 1-klik deploy berjalan lancar.
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Step 1: Deploy */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Rocket className="size-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              {isEn ? "Step 1: 1-Click Deploy" : "Langkah 1: Pasang Aplikasi dengan 1 Klik"}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-muted-foreground leading-relaxed">
          {isEn ? (
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>Click the <strong className="text-foreground">Deploy to Cloudflare</strong> button above.</li>
              <li><strong className="text-foreground">Select your Git account</strong> (GitHub) where Cloudflare will clone the repository.</li>
              <li>Enable <strong className="text-foreground">Private repository</strong> so your personal database configuration stays secure.</li>
              <li>Verify the <strong className="text-foreground">Build command</strong> is set to <code className="rounded-sm bg-secondary px-1 py-0.5 text-foreground">npx opennextjs-cloudflare build</code>.</li>
              <li>Review other required settings (such as the project name and automatic D1 database creation).</li>
              <li>Click <strong className="text-foreground">Deploy</strong> and wait 2–3 minutes until it finishes.</li>
              <li>After deployment finishes, open the <strong className="text-foreground">Domains</strong> tab and toggle on <strong className="text-foreground">Worker URL</strong> (production) so your app gets a public URL.</li>
              <li>You can click <strong className="text-foreground">Visit</strong> to open your site, though it will show an error because the database isn&apos;t set up yet — continue to <strong className="text-foreground">Step 2</strong> below.</li>
            </ol>
          ) : (
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>
                Klik tombol <strong className="text-foreground">Deploy to Cloudflare</strong> di atas.
              </li>
              <li>
                <strong className="text-foreground">Pilih akun Git (GitHub)</strong> kamu sebagai tempat Cloudflare menyalin repositori aplikasi.
              </li>
              <li>
                Aktifkan <strong className="text-foreground">Private repository</strong> agar konfigurasi database pribadimu tetap aman.
              </li>
              <li>
                Pastikan <strong className="text-foreground">Build command</strong> terisi <code className="rounded-sm bg-secondary px-1 py-0.5 text-foreground">npx opennextjs-cloudflare build</code>.
              </li>
              <li>
                Periksa pengaturan lain yang diperlukan (seperti nama project dan pembuatan database D1 otomatis).
              </li>
              <li>
                Klik <strong className="text-foreground">Deploy</strong> dan tunggu 2–3 menit sampai
                prosesnya selesai.
              </li>
              <li>
                Setelah selesai, buka tab <strong className="text-foreground">Domains</strong> lalu aktifkan (toggle ON) <strong className="text-foreground">Worker URL</strong> (production) agar aplikasi memiliki URL publik.
              </li>
              <li>
                Kamu sudah bisa klik <strong className="text-foreground">Visit</strong> untuk membuka webmu sendiri, namun akan muncul error karena database belum disiapkan — lanjut ke <strong className="text-foreground">Langkah 2</strong> di bawah.
              </li>
            </ol>
          )}
        </CardContent>
      </Card>

      {/* Step 2: Database */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                {isEn ? "Step 2: Setup Database (Copy-Paste)" : "Langkah 2: Siapkan Database (Cukup Copy-Paste)"}
              </CardTitle>
            </div>
            <Button variant="outline" size="xs" onClick={handleCopySql}>
              {copied ? (
                <>
                  <Check className="size-3.5 text-primary" />
                  {isEn ? "Copied!" : "Tersalin!"}
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  {isEn ? "Copy SQL Code" : "Salin Kode SQL"}
                </>
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-muted-foreground leading-relaxed">
          {isEn ? (
            <>
              <p>To let the app store data, run the SQL code below <strong className="text-foreground">just once</strong>:</p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>Open <a href="https://dash.cloudflare.com" target="_blank" rel="noopener noreferrer" className="underline text-foreground">Cloudflare Dashboard</a>, then go to <strong className="text-foreground">Storage &amp; Databases → D1 SQL Database</strong>.</li>
                <li>Click the newly created database (usually named <code className="rounded-sm bg-secondary px-1 py-0.5 text-foreground">monthly-db</code>).</li>
                <li>Open the <strong className="text-foreground">Console</strong> tab.</li>
                <li>Click <strong className="text-foreground">Copy SQL Code</strong> at the top-right of this card, <strong className="text-foreground">Paste</strong> it into the Console, and click <strong className="text-foreground">Execute</strong>.</li>
              </ol>
            </>
          ) : (
            <>
              <p>Supaya aplikasi bisa menyimpan data, jalankan kode SQL di bawah ini <strong className="text-foreground">1 kali saja</strong>:</p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>Buka <a href="https://dash.cloudflare.com" target="_blank" rel="noopener noreferrer" className="underline text-foreground">Dashboard Cloudflare</a>, lalu di menu kiri pilih <strong className="text-foreground">Storage &amp; Databases → D1 SQL Database</strong>.</li>
                <li>Klik database yang baru dibuat (biasanya bernama <code className="rounded-sm bg-secondary px-1 py-0.5 text-foreground">monthly-db</code>).</li>
                <li>Buka tab <strong className="text-foreground">Console</strong>.</li>
                <li>Klik tombol <strong className="text-foreground">Salin Kode SQL</strong> di kanan atas kartu ini, <strong className="text-foreground">Paste</strong> ke kotak Console, lalu klik <strong className="text-foreground">Execute</strong>.</li>
              </ol>
            </>
          )}
        </CardContent>
      </Card>

      {/* Step 3: Done */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              {isEn ? "Step 3: Done & Start Using" : "Langkah 3: Selesai & Mulai Pakai"}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-muted-foreground leading-relaxed">
          {isEn ? (
            <>
              <p>Go back to <strong className="text-foreground">Workers &amp; Pages</strong> in Cloudflare, click your app, and open its URL (e.g. <code className="rounded-sm bg-secondary px-1 py-0.5 text-foreground">monthly.your-name.workers.dev</code>).</p>
              <p>Create your first monthly period and start tracking. This <strong className="text-foreground">Install Guide</strong> menu is automatically hidden on your own deployment.</p>
            </>
          ) : (
            <>
              <p>Buka kembali menu <strong className="text-foreground">Workers &amp; Pages</strong> di Cloudflare, klik aplikasi kamu, lalu buka link website-nya (contoh: <code className="rounded-sm bg-secondary px-1 py-0.5 text-foreground">monthly.nama-kamu.workers.dev</code>).</p>
              <p>Buat periode bulan pertama kamu dan mulai catat keuangan. Menu <strong className="text-foreground">Install Guide</strong> ini otomatis hilang di website milikmu sendiri.</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Step 4: Cloudflare Zero Trust (One-Time PIN) */}
      <Card className="md:col-span-2">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" />
            <CardTitle className="text-sm font-semibold">
              {isEn
                ? "Step 4 (Optional): Secure with One-Time PIN (Cloudflare Zero Trust)"
                : "Langkah 4 (Opsional): Amankan Web dengan One-Time PIN (Cloudflare Zero Trust)"}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-muted-foreground leading-relaxed">
          {isEn ? (
            <>
              <p>To ensure only you and your family can access this finance app, enable email login protection (free in Cloudflare Zero Trust):</p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>In Cloudflare Dashboard, open <strong className="text-foreground">Zero Trust</strong> (choose the <strong className="text-foreground">Free</strong> plan if prompted).</li>
                <li>Go to <strong className="text-foreground">Access → Applications → Add an application → Self-hosted</strong>.</li>
                <li>Enter an app name and your Worker URL (e.g. <code className="rounded-sm bg-secondary px-1 py-0.5 text-foreground">monthly.your-name.workers.dev</code>).</li>
                <li>Add an <strong className="text-foreground">Allow</strong> policy, then under <strong className="text-foreground">Include → Emails</strong> add your email and your partner&apos;s email.</li>
                <li>Under <strong className="text-foreground">Authentication</strong>, make sure <strong className="text-foreground">One-time PIN</strong> is enabled, then save. Every visit will now require an email OTP code.</li>
              </ol>
            </>
          ) : (
            <>
              <p>Agar hanya kamu dan keluarga yang bisa membuka halaman keuangan ini, aktifkan proteksi login email (gratis di Cloudflare Zero Trust):</p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>Di Dashboard Cloudflare, buka menu <strong className="text-foreground">Zero Trust</strong> (pilih paket <strong className="text-foreground">Free</strong> jika diminta).</li>
                <li>Masuk ke <strong className="text-foreground">Access → Applications → Add an application → Self-hosted</strong>.</li>
                <li>Isi nama aplikasi dan masukkan alamat website Worker kamu (contoh: <code className="rounded-sm bg-secondary px-1 py-0.5 text-foreground">monthly.nama-kamu.workers.dev</code>).</li>
                <li>Tambahkan Policy <strong className="text-foreground">Allow</strong>, lalu di <strong className="text-foreground">Include → Emails</strong> masukkan email kamu dan pasangan.</li>
                <li>Pada bagian <strong className="text-foreground">Authentication</strong>, pastikan <strong className="text-foreground">One-time PIN</strong> aktif, lalu simpan. Sekarang setiap akses akan diminta kode OTP lewat email.</li>
              </ol>
            </>
          )}
        </CardContent>
      </Card>

      {/* Step 5: Updating the App */}
      <Card className="md:col-span-2">
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Rocket className="size-4 text-primary" />
              <CardTitle className="text-sm font-semibold">
                {isEn
                  ? "Step 5 (Optional): How to Get App Updates"
                  : "Langkah 5 (Opsional): Cara Update Aplikasi"}
              </CardTitle>
            </div>
            <Button variant="outline" size="xs" onClick={handleCopySync}>
              {copiedSync ? (
                <>
                  <Check className="size-3.5 text-primary" />
                  {isEn ? "Copied!" : "Tersalin!"}
                </>
              ) : (
                <>
                  <Copy className="size-3.5" />
                  {isEn ? "Copy Workflow" : "Salin Workflow"}
                </>
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-muted-foreground leading-relaxed">
          {isEn ? (
            <>
              <p>
                Because Cloudflare creates a standalone repository, set up this workflow <strong className="text-foreground">once</strong> in your GitHub repo so you can pull future updates with 1 click:
              </p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>Open your cloned repository on <strong className="text-foreground">GitHub.com</strong> and go to the <strong className="text-foreground">Actions</strong> tab.</li>
                <li>Click <strong className="text-foreground">set up a workflow yourself</strong>, paste the YAML code below, and click <strong className="text-foreground">Commit changes</strong>.</li>
                <li>Whenever there is a new update, just open <strong className="text-foreground">Actions → Sync Update from Bulananku → Run workflow</strong>.</li>
              </ol>
            </>
          ) : (
            <>
              <p>
                Karena Cloudflare membuatkan repositori terpisah, pasang workflow ini <strong className="text-foreground">cukup 1 kali</strong> di GitHub kamu agar nanti bisa tarik update dengan 1 klik:
              </p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>Buka repositori milikmu di <strong className="text-foreground">GitHub.com</strong>, lalu masuk ke tab <strong className="text-foreground">Actions</strong>.</li>
                <li>Klik <strong className="text-foreground">set up a workflow yourself</strong>, tempel (paste) kode YAML di bawah ini, lalu klik <strong className="text-foreground">Commit changes</strong>.</li>
                <li>Kapan pun ada update baru, cukup buka <strong className="text-foreground">Actions → Sync Update from Bulananku → Run workflow</strong>.</li>
              </ol>
            </>
          )}
          <pre className="overflow-x-auto rounded-md border border-border bg-secondary/40 p-3 text-[11px] text-foreground">
            {SYNC_WORKFLOW_YML}
          </pre>
          <div className="rounded-md border border-border bg-secondary/40 p-2.5 space-y-1">
            <p className="font-medium text-foreground">
              {isEn ? "Alternative: Fork Yourself on GitHub" : "Alternatif: Fork Sendiri di GitHub"}
            </p>
            <p>
              {isEn
                ? "If you don't need a Private repo, you can fork pertamaks/bulananku directly on GitHub and connect it to Cloudflare following the same guide above. You'll get GitHub's built-in \"Sync fork → Update branch\" button without setting up any workflow."
                : "Jika tidak butuh repo Private, kamu bisa langsung Fork pertamaks/bulananku di GitHub lalu hubungkan ke Cloudflare mengikuti panduan di atas. Kelebihannya, kamu langsung dapat tombol bawaan \"Sync fork → Update branch\" di GitHub tanpa perlu setup workflow."}
            </p>
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
