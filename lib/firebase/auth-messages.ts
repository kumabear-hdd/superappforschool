export function extractFirebaseErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object' || !('code' in error)) return ''
  const raw = String((error as { code?: unknown }).code ?? '').trim()
  return /^[a-z0-9/_-]{1,80}$/i.test(raw) ? raw : ''
}

const authErrorMessages: Record<string, string> = {
  'auth/invalid-credential': 'Email atau kata sandi tidak sesuai.',
  'auth/wrong-password': 'Kata sandi tidak sesuai.',
  'auth/user-not-found': 'Akun tidak ditemukan. Periksa email atau buat akun baru.',
  'auth/user-disabled': 'Akun ini dinonaktifkan. Hubungi administrator.',
  'auth/email-already-in-use': 'Email ini sudah terdaftar. Silakan masuk.',
  'auth/weak-password': 'Kata sandi terlalu lemah. Gunakan minimal 10 karakter.',
  'auth/password-does-not-meet-requirements': 'Kata sandi belum memenuhi kebijakan keamanan Firebase (kombinasi huruf besar, huruf kecil, angka, atau simbol).',
  'auth/missing-password': 'Kata sandi wajib diisi.',
  'auth/invalid-email': 'Format email belum benar.',
  'auth/operation-not-allowed': 'Pendaftaran dengan email dan kata sandi belum diaktifkan di Firebase Authentication.',
  'auth/admin-restricted-operation': 'Pendaftaran akun baru sedang dibatasi oleh administrator proyek Firebase.',
  'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi beberapa saat.',
  'auth/network-request-failed': 'Koneksi terganggu. Periksa jaringan lalu coba lagi.',
  'auth/invalid-api-key': 'Konfigurasi kunci API Firebase tidak valid. Periksa pengaturan proyek.',
  'auth/app-not-authorized': 'Aplikasi ini belum diotorisasi untuk proyek Firebase yang dikonfigurasi.',
  'auth/unauthorized-domain': 'Domain ini belum diotorisasi di Firebase Authentication.',
  'auth/unauthorized-continue-uri': 'URL verifikasi email belum diotorisasi di Firebase Authentication.',
  'auth/invalid-continue-uri': 'URL verifikasi email tidak valid.',
  'auth/quota-exceeded': 'Kuota layanan autentikasi terlampaui. Coba lagi nanti.',
  'auth/recaptcha-not-enabled': 'Verifikasi keamanan reCAPTCHA belum diaktifkan di Firebase.',
  'auth/missing-recaptcha-token': 'Token verifikasi keamanan tidak tersedia. Muat ulang halaman dan coba lagi.',
  'auth/invalid-recaptcha-token': 'Verifikasi keamanan gagal. Muat ulang halaman dan coba lagi.',
  'auth/popup-closed-by-user': 'Jendela masuk Google ditutup sebelum selesai.',
  'auth/popup-blocked': 'Pop-up diblokir oleh browser. Izinkan pop-up untuk melanjutkan.',
  'auth/cancelled-popup-request': 'Permintaan masuk Google dibatalkan.',
  'auth/account-exists-with-different-credential': 'Email ini sudah terdaftar dengan metode masuk lain.',
  'auth/requires-recent-login': 'Sesi Anda perlu masuk ulang untuk melanjutkan tindakan ini.',
  'auth/internal-error': 'Layanan autentikasi mengalami kendala internal. Periksa pengaturan proyek Firebase dan coba lagi.',
}

const firestoreProfileErrorMessages: Record<string, string> = {
  'permission-denied': 'Akun autentikasi berhasil dibuat, namun penyimpanan profil ditolak oleh aturan Firestore (permission-denied).',
  unavailable: 'Akun autentikasi berhasil dibuat, namun Cloud Firestore sedang tidak tersedia. Coba sinkronkan ulang profil.',
  'not-found': 'Akun autentikasi berhasil dibuat, namun database Cloud Firestore belum tersedia pada proyek ini.',
  'failed-precondition': 'Akun autentikasi berhasil dibuat, namun kondisi database belum siap menyimpan profil.',
  unauthenticated: 'Sesi autentikasi belum siap saat menyimpan profil. Coba sinkronkan ulang.',
  'deadline-exceeded': 'Waktu tunggu penyimpanan profil habis. Coba sinkronkan ulang.',
  'resource-exhausted': 'Kuota Firestore terlampaui saat menyimpan profil. Coba lagi nanti.',
}

export function mapAuthErrorMessage(code: string): string {
  if (code && authErrorMessages[code]) return authErrorMessages[code]
  if (code) return `Permintaan autentikasi belum berhasil (${code}). Periksa kembali data dan konfigurasi Firebase Anda.`
  return 'Permintaan autentikasi belum berhasil. Periksa kembali data Anda dan coba lagi.'
}

export function mapFirestoreProfileErrorMessage(code: string): string {
  if (code && firestoreProfileErrorMessages[code]) return firestoreProfileErrorMessages[code]
  if (code) return `Akun autentikasi berhasil dibuat, namun profil pengguna gagal disimpan (${code}). Silakan coba sinkronkan ulang.`
  return 'Akun autentikasi berhasil dibuat, namun profil pengguna gagal disimpan. Silakan coba sinkronkan ulang.'
}
