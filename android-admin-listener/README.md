# BloxFi QRIS Auto-Verifier — Sistem Terintegrasi `bloxfi.id`

Sistem pembayaran QRIS Statis → Dinamis EMVCo otomatis yang menghubungkan **Website BloxFi (Next.js + Coolify VPS + SQLite)** dengan **Aplikasi Android Admin (`NotificationListenerService`)**.

---

## 1. Struktur Folder Proyek

```text
BloxFi/
├── lib/
│   └── qris-emvco.ts                          # Konversi QRIS Statis -> QRIS Dinamis EMVCo (Tag 01=12, Tag 54, CRC-16/CCITT-FALSE)
├── app/api/
│   ├── orders/route.ts                        # Generate kode unik 3 digit anti-tabrakan & string QRIS Dinamis server-side
│   ├── webhooks/payment-notification/route.ts # Handler POST /api/webhooks/payment-notification (HMAC-SHA256 + dedup event_id)
│   └── admin/android-listener/route.ts        # API konfigurasi QRIS Statis, rotasi API Key & HMAC Secret, dan 1-Click Pairing
├── components/
│   ├── CheckoutStage.tsx                      # Checkout QRIS Dinamis (Auto-Verified · Tanpa Fee)
│   └── admin/AdminDirectQrisPanel.tsx         # Panel Admin BloxFi: QRIS Statis -> Dinamis & Android Admin Listener
└── android-admin-listener/                    # Proyek Android Studio (Kotlin + Jetpack Compose + Room + WorkManager)
    ├── build.gradle.kts
    ├── settings.gradle.kts
    └── app/
        ├── build.gradle.kts
        └── src/main/
            ├── AndroidManifest.xml
            └── java/id/bloxfi/adminlistener/
                ├── data/
                │   ├── AppDatabase.kt
                │   ├── ListenerPreferences.kt       # EncryptedSharedPreferences (AES256-GCM)
                │   ├── NotificationQueueDao.kt
                │   └── NotificationQueueEntity.kt   # Antrean SQLite/Room (PENDING / SENT / FAILED)
                ├── network/
                │   └── WebhookClient.kt             # HTTPS POST + x-api-key + HMAC-SHA256 x-webhook-signature
                ├── parser/
                │   └── PaymentAmountParser.kt       # Ekstrak nominal Rupiah & filter kata kunci pembayaran masuk
                ├── service/
                │   └── PaymentNotificationListener.kt # NotificationListenerService event-driven
                ├── worker/
                │   └── UploadNotificationWorker.kt  # WorkManager backoff otomatis saat offline/retry
                └── ui/
                    ├── BloxFiTheme.kt               # Tema Material 3 Royal Sapphire Blue (#003BFF)
                    └── MainActivity.kt              # UI pengaturan URL/Key/App & log pengiriman live
```

---

## 2. Langkah Setup Lengkap (Panel Admin BloxFi & HP Admin)

### A. Setup di Panel Admin (`https://bloxfi.id/panel.control.bloxfi`)
1. Login ke Panel Admin BloxFi → buka tab **Gateway & Toko**.
2. Pada kartu **QRIS Statis → Dinamis (EMVCo Merchant Sendiri)**:
   - Upload foto QRIS Statis merchant (GoBiz / GoPay Merchant / Shopee / DANA Bisnis / OVO Merchant / BCA / BRI / Mandiri / SeaBank) atau tempel string payload EMVCo (`000201...`).
   - Aktifkan toggle **QRIS Aktif** & **Kode Unik 3 Digit**, lalu klik **Simpan QRIS Statis**.
3. Pada kartu **Android Admin Notification Listener (Auto-Verified QRIS)**:
   - Klik **Rotasi API Key & Secret Baru** untuk membuat pasangan kunci 256-bit terenkripsi AES-256-GCM.
   - Aktifkan toggle **Listener Diaktifkan**, pilih aplikasi e-wallet/bank yang dipantau, lalu klik **Simpan Pengaturan Listener**.
   - Klik **Salin Kode Pairing 1-Klik** (`bloxfi-pair://v1?...`).

### B. Setup Aplikasi Android Admin (`BloxFi Payment Listener`)
1. Buka folder **`android-admin-listener/`** menggunakan Android Studio (JDK 17, minSdk 26 / Android 8.0+) atau build via GitHub Actions (`.github/workflows/build-apk.yml`).
2. Install APK ke HP Admin khusus yang menerima notifikasi QRIS masuk.
3. Buka aplikasi **BloxFi Payment Listener**:
   - Aktifkan izin **Akses Notifikasi Android** untuk **BloxFi QRIS Auto-Verifier**.
   - Matikan pembatasan baterai (*Battery Optimization -> Unrestricted*) agar Android tidak mematikan service di latar belakang.
   - Tekan tombol **Tempel Kode Pairing 1-Klik** (otomatis mengisi Webhook URL `https://bloxfi.id/api/webhooks/payment-notification`, `x-api-key`, `HMAC Secret`, dan daftar aplikasi terpantau).
   - Klik **Tes Koneksi Webhook** hingga muncul status sukses.

---

## 3. Catatan Keamanan Penting
- **100% Anti-Manipulasi Harga**: Total pembayaran, kode unik 3 digit, dan string QRIS Dinamis EMVCo dihitung sepenuhnya di server (`app/api/orders/route.ts`).
- **HTTPS-Only & Verifikasi Signature Waktu-Konstan**: `WebhookClient` menolak URL non-HTTPS, menandatangani `${timestamp}.${jsonBody}` dengan HMAC-SHA256, dan server memverifikasi `x-api-key`, jendela waktu ±5 menit, serta `x-webhook-signature` dengan `crypto.timingSafeEqual`.
- **Anti-Duplikasi (Idempotency)**: Setiap notifikasi memiliki `event_id` unik yang dideduplikasi oleh server sehingga retry dari `WorkManager` tidak akan memproses order dua kali.
