# Panduan Deploy (Cloudflare Workers & D1)

Panduan untuk men-deploy **bulananku** ke **Cloudflare Workers** menggunakan `@opennextjs/cloudflare` dan database **Cloudflare D1**.

## Opsi 1: 1-Click Deploy (Direkomendasikan)

Klik tombol di bawah untuk langsung men-deploy ke akun Cloudflare kamu sendiri (Cloudflare akan otomatis meng-fork repo, membuat database D1 baru, dan mengisi `database_id` di [wrangler.jsonc](file:///e:/Github/bulananku/wrangler.jsonc)):

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/pertamaks/bulananku)

---

## Opsi 2: Deploy Manual via Cloudflare Dashboard / CLI

### 1. Prasyarat (Sekali di Awal)

#### a. Database D1 (Remote)
Pastikan database D1 sudah dibuat di akun Cloudflare dan terhubung di [wrangler.jsonc](file:///e:/Github/bulananku/wrangler.jsonc).

Jalankan migrasi skema ke database remote dari terminal lokal:

```bash
npm run db:migrate:remote
```

#### b. Permission API Token (untuk Build & Deploy)
Pastikan API token (`CLOUDFLARE_API_TOKEN` / Build token) di **https://dash.cloudflare.com/profile/api-tokens** memiliki permission di **Account policy → Developer Platform**:
- **Workers Scripts** → **Edit / Write**
- **D1** → **Edit / Write** *(jika menjalankan migrasi DB otomatis saat build)*

### 2. Konfigurasi Build di Cloudflare Workers

Di dashboard Cloudflare (**Workers & Pages → Settings → Build**), gunakan pengaturan berikut:

- **Build command**:
  ```bash
  npx opennextjs-cloudflare build
  ```
- **Deploy command**:
  ```bash
  npx wrangler deploy
  ```

*(Jika ingin migrasi DB otomatis setiap kali deploy, gunakan Build command: `npx wrangler d1 migrations apply monthly-db --remote && npx opennextjs-cloudflare build`)*
