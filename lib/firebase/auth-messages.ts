export type AuthFailureStage =
  | 'firebase-init'
  | 'auth-signup'
  | 'auth-signin'
  | 'auth-google-signin'
  | 'auth-password-reset'
  | 'auth-profile-update'
  | 'firestore-profile-sync'
  | 'email-verification'

export type AuthErrorSource =
  | 'firebase-auth'
  | 'firebase-firestore'
  | 'firebase-init'
  | 'browser-network'
  | 'runtime'

export type AuthDiagnostic = {
  stage: AuthFailureStage
  errorCode: string | null
  errorSource: AuthErrorSource
  safeMessage: string
}

function redactUrlsInCode(code: string): string {
  return code.replace(/https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?(?:\/[a-z0-9._~:/?#[\]@!$&'()*+,;=%-]*)?/gi, '[url]')
}

export function extractFirebaseErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object' || !('code' in error)) return ''
  const raw = redactUrlsInCode(String((error as { code?: unknown }).code ?? '').trim())
  return /^[a-z0-9/_.:[\]-]{1,120}$/i.test(raw) ? raw : ''
}

function extractSafeErrorName(error: unknown): string {
  if (!error || typeof error !== 'object') return ''
  const name = 'name' in error ? String((error as { name?: unknown }).name ?? '').trim() : ''
  return /^[a-z0-9_.-]{1,60}$/i.test(name) ? name : ''
}

function extractRawMessageLower(error: unknown): string {
  if (typeof error === 'string') return error.toLowerCase()
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '').toLowerCase()
  }
  return ''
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
  'auth/network-request-failed': 'Koneksi ke layanan Firebase Authentication gagal atau diblokir oleh jaringan/browser.',
  'auth/invalid-api-key': 'Konfigurasi kunci API Firebase tidak valid. Periksa NEXT_PUBLIC_FIREBASE_API_KEY.',
  'auth/app-not-authorized': 'Aplikasi ini belum diotorisasi untuk proyek Firebase yang dikonfigurasi.',
  'auth/unauthorized-domain': 'Domain ini belum diotorisasi di Firebase Authentication (Authorized domains).',
  'auth/unauthorized-continue-uri': 'URL verifikasi email belum diotorisasi di Firebase Authentication.',
  'auth/invalid-continue-uri': 'URL verifikasi email tidak valid.',
  'auth/quota-exceeded': 'Kuota layanan autentikasi terlampaui. Coba lagi nanti.',
  'auth/recaptcha-not-enabled': 'Verifikasi keamanan reCAPTCHA belum diaktifkan di Firebase.',
  'auth/missing-recaptcha-token': 'Token verifikasi keamanan reCAPTCHA tidak tersedia. Muat ulang halaman dan coba lagi.',
  'auth/invalid-recaptcha-token': 'Verifikasi keamanan reCAPTCHA gagal. Muat ulang halaman dan coba lagi.',
  'auth/popup-closed-by-user': 'Jendela masuk Google ditutup sebelum selesai.',
  'auth/popup-blocked': 'Pop-up Google diblokir oleh browser atau iframe. Izinkan pop-up, buka di tab baru, atau gunakan alur redirect Google.',
  'auth/cancelled-popup-request': 'Permintaan masuk Google dibatalkan.',
  'auth/account-exists-with-different-credential': 'Email ini sudah terdaftar dengan metode masuk lain.',
  'auth/requires-recent-login': 'Sesi Anda perlu masuk ulang untuk melanjutkan tindakan ini.',
  'auth/internal-error': 'Layanan autentikasi mengalami kendala internal. Periksa pengaturan proyek Firebase dan coba lagi.',
  'auth/configuration-not-found': 'Konfigurasi Firebase Authentication belum diinisialisasi pada proyek ini.',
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
  if (code) {
    const normalized = code.toLowerCase()
    if (normalized.includes('referer') || normalized.includes('referrer')) {
      return `Kunci API Firebase memblokir domain/referer ini (${code}). Periksa pembatasan HTTP referrer pada Google Cloud API Key.`
    }
    if (normalized.includes('api-key-not-valid') || normalized.includes('api_key_invalid')) {
      return `Kunci API Firebase tidak valid (${code}). Periksa NEXT_PUBLIC_FIREBASE_API_KEY di environment deployment tanpa tanda kutip/spasi lalu redeploy.`
    }
    if (normalized.includes('configuration-not-found')) {
      return `Konfigurasi Firebase Authentication belum ditemukan pada proyek (${code}). Pastikan Authentication sudah diaktifkan di Firebase Console.`
    }
    if (normalized.includes('signup-disabled') || normalized.includes('operation-not-allowed')) {
      return `Pendaftaran akun baru dinonaktifkan pada proyek Firebase (${code}).`
    }
    if (normalized.includes('recaptcha')) {
      return `Verifikasi keamanan reCAPTCHA Firebase gagal (${code}). Periksa pengaturan reCAPTCHA/domain terotorisasi.`
    }
    return `Permintaan autentikasi gagal dengan kode Firebase ${code}. Periksa konfigurasi proyek dan jaringan.`
  }
  return 'Permintaan autentikasi belum berhasil. Terjadi kesalahan non-Firebase sebelum respons Firebase Authentication diterima.'
}

export function mapFirestoreProfileErrorMessage(code: string): string {
  if (code && firestoreProfileErrorMessages[code]) return firestoreProfileErrorMessages[code]
  if (code) return `Akun autentikasi berhasil dibuat, namun profil pengguna gagal disimpan (${code}). Silakan coba sinkronkan ulang.`
  return 'Akun autentikasi berhasil dibuat, namun profil pengguna gagal disimpan. Silakan coba sinkronkan ulang.'
}

export function buildAuthDiagnostic(stage: AuthFailureStage, error: unknown): AuthDiagnostic {
  const code = extractFirebaseErrorCode(error)
  const errorName = extractSafeErrorName(error)
  const rawMessage = extractRawMessageLower(error)

  if (stage === 'firebase-init') {
    return {
      stage,
      errorCode: code || null,
      errorSource: 'firebase-init',
      safeMessage: code
        ? `Inisialisasi Firebase klien gagal (${code}). Periksa konfigurasi variabel Firebase Web.`
        : `Inisialisasi layanan Firebase klien gagal${errorName ? ` (${errorName})` : ''}. Periksa konfigurasi Firebase dan lingkungan browser.`,
    }
  }

  if (stage === 'firestore-profile-sync') {
    return {
      stage,
      errorCode: code || null,
      errorSource: code ? 'firebase-firestore' : 'runtime',
      safeMessage: mapFirestoreProfileErrorMessage(code),
    }
  }

  if (stage === 'email-verification') {
    return {
      stage,
      errorCode: code || null,
      errorSource: code ? 'firebase-auth' : 'runtime',
      safeMessage: code
        ? `Akun dan profil berhasil dibuat, namun email verifikasi gagal dikirim (${code}). Anda dapat mengirim ulang dari halaman verifikasi.`
        : 'Akun dan profil berhasil dibuat, namun pengiriman email verifikasi gagal oleh kesalahan browser/runtime.',
    }
  }

  if (code) {
    return {
      stage,
      errorCode: code,
      errorSource: 'firebase-auth',
      safeMessage: mapAuthErrorMessage(code),
    }
  }

  if (
    rawMessage.includes('failed to fetch') ||
    rawMessage.includes('networkerror') ||
    rawMessage.includes('load failed') ||
    rawMessage.includes('network request failed') ||
    errorName === 'AbortError'
  ) {
    return {
      stage,
      errorCode: null,
      errorSource: 'browser-network',
      safeMessage: `Permintaan jaringan browser ke layanan autentikasi gagal${errorName ? ` (${errorName})` : ''}. Periksa koneksi, pemblokir iklan, CSP, atau ekstensi browser.`,
    }
  }

  if (rawMessage.includes('recaptcha')) {
    return {
      stage,
      errorCode: null,
      errorSource: 'firebase-auth',
      safeMessage: `Skrip atau verifikasi reCAPTCHA Firebase gagal dimuat${errorName ? ` (${errorName})` : ''}. Periksa kebijakan CSP, pemblokir skrip, dan domain terotorisasi.`,
    }
  }

  return {
    stage,
    errorCode: null,
    errorSource: 'runtime',
    safeMessage: `Terjadi kesalahan non-Firebase pada tahap ${stage}${errorName ? ` (${errorName})` : ''} sebelum Firebase Auth mengembalikan kode error.`,
  }
}
