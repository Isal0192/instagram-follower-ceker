# IG Follower Manager

Ekstensi Chrome (Manifest V3) untuk mengelola follower Instagram, mengecek akun yang tidak follow back, mengekspor data, serta melakukan pengecekan profil publik (OSINT).

## Fitur Utama

1. **Scan Akun**
   - Mengambil daftar **Following** dan **Followers** akun Instagram yang sedang login.
   - Mengelompokkan hasil menjadi:
     - **Gak Folback**: Akun yang kamu follow tapi tidak follow back.
     - **Fans**: Akun yang follow kamu tapi belum kamu folback.
     - **Mutual**: Akun yang saling follow.
2. **Pilih & Unfollow Aman**
   - Pilih akun satu per satu dengan **checkbox** atau gunakan **Pilih semua** (mendukung filter pencarian).
   - **Mode API**: Unfollow langsung dari tab `instagram.com` mana saja.
   - **Mode DOM Klik**: Scroll & klik tombol unfollow otomatis di daftar *Following*.
   - **Jeda Aman**: Pilihan jeda acak `8–15 detik` (Aman) atau `5–9 detik` (Normal), dilengkapi tombol **Stop**.
3. **Whitelist**
   - Tandai akun penting agar tidak ikut ter-unfollow dan tersimpan di tab **Whitelist**.
4. **Ekspor Data (CSV & JSON)**
   - Ekspor daftar akun dari tab aktif (**Gak Folback**, **Fans**, **Mutual**, atau **Whitelist**) ke format `.csv` atau `.json`.
5. **OSINT (Cek Profil Publik)**
   - Cek informasi publik username Instagram: User ID, nama, bio, jumlah post/followers/following, serta status *Public/Private*, *Verified*, dan *Business*.
   - Tautan pintas jejak di Instagram: **Mention di IG**, **Nama di IG**, dan **Arsip IG (Wayback)**.

## Struktur Folder

```text
├── manifest.json              # Konfigurasi ekstensi Chrome (MV3)
├── content.js                 # Router pesan antara popup & modul content script
├── popup.html                 # Struktur UI popup
├── popup.css                  # Styling UI popup
├── popup.js                   # Entry point & event listener popup
└── src/
    ├── content/
    │   ├── ig-api.js          # Klien API Instagram (scan, unfollow, profil)
    │   └── unfollow-dom.js    # Logika unfollow berbasis scroll & klik DOM
    ├── popup/
    │   ├── state.js           # State aplikasi & filter dataset
    │   └── ui.js              # Rendering DOM daftar user & hasil OSINT
    └── shared/
        ├── storage.js         # Wrapper chrome.storage.local
        └── export.js          # Utilitas ekspor CSV & JSON
