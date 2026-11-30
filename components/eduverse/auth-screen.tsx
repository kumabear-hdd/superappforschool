'use client'

import { useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, updateProfile, type User } from 'firebase/auth'
import { ArrowRight, BookOpenCheck, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import { extractFirebaseErrorCode, mapAuthErrorMessage, mapFirestoreProfileErrorMessage } from '@/lib/firebase/auth-messages'
import { getFirebaseServices } from '@/lib/firebase/client'
import { syncUserProfile } from '@/lib/firebase/user-profile'

type AuthMode = 'login' | 'register' | 'reset'

export function AuthScreen({ firebaseReady }: { firebaseReady: boolean }) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pendingProfileUser, setPendingProfileUser] = useState<User | null>(null)

  async function completeRegistrationProfileAndVerification(
    services: NonNullable<ReturnType<typeof getFirebaseServices>>,
    authUser: User,
    preferredName: string,
    shouldUpdateDisplayName: boolean,
  ) {
    if (shouldUpdateDisplayName && preferredName) {
      try {
        await updateProfile(authUser, { displayName: preferredName })
      } catch (caught) {
        const code = extractFirebaseErrorCode(caught)
        console.warn('[eduverse-auth] Display name update failed:', code || 'unknown')
      }
    }

    try {
      await syncUserProfile(services.db, authUser, preferredName)
      setPendingProfileUser(null)
    } catch (caught) {
      const code = extractFirebaseErrorCode(caught)
      console.warn('[eduverse-auth] Registration Firestore profile sync failed:', code || 'unknown')
      setPendingProfileUser(authUser)
      setError(mapFirestoreProfileErrorMessage(code))
      return
    }

    try {
      await sendEmailVerification(authUser)
      setMessage('Akun berhasil dibuat. Periksa email Anda untuk memverifikasi alamat sebelum melanjutkan.')
    } catch (caught) {
      const code = extractFirebaseErrorCode(caught)
      console.warn('[eduverse-auth] Verification email dispatch failed:', code || 'unknown')
      setError(`Akun dan profil berhasil dibuat, namun email verifikasi gagal dikirim (${code || 'unknown'}). Anda dapat mengirim ulang dari halaman verifikasi.`)
    }
  }

  async function handleRetryProfileSync() {
    setMessage('')
    setError('')
    const services = getFirebaseServices()
    const targetUser = pendingProfileUser ?? services?.auth.currentUser ?? null
    if (!services || !targetUser) {
      setError('Sesi autentikasi tidak tersedia untuk sinkronisasi profil.')
      return
    }

    setBusy(true)
    try {
      await completeRegistrationProfileAndVerification(services, targetUser, name.trim(), false)
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    const services = getFirebaseServices()
    if (!services) {
      setError('Firebase belum terhubung. Lengkapi konfigurasi proyek sebelum menggunakan autentikasi.')
      return
    }

    setBusy(true)
    try {
      if (mode === 'register') {
        const existingUser = pendingProfileUser ?? services.auth.currentUser
        let authUser: User
        let newlyCreated = false

        if (existingUser) {
          authUser = existingUser
        } else {
          try {
            const credential = await createUserWithEmailAndPassword(services.auth, email.trim(), password)
            authUser = credential.user
            newlyCreated = true
          } catch (caught) {
            const code = extractFirebaseErrorCode(caught)
            console.warn('[eduverse-auth] Sign-up failed:', code || 'unknown')
            setError(mapAuthErrorMessage(code))
            return
          }
        }

        await completeRegistrationProfileAndVerification(services, authUser, name.trim(), newlyCreated)
        return
      }

      if (mode === 'reset') {
        try {
          await sendPasswordResetEmail(services.auth, email.trim())
          setMessage('Jika alamat email terdaftar, instruksi pemulihan kata sandi akan dikirim.')
        } catch (caught) {
          const code = extractFirebaseErrorCode(caught)
          console.warn('[eduverse-auth] Password reset failed:', code || 'unknown')
          setError(mapAuthErrorMessage(code))
        }
        return
      }

      try {
        await signInWithEmailAndPassword(services.auth, email.trim(), password)
      } catch (caught) {
        const code = extractFirebaseErrorCode(caught)
        console.warn('[eduverse-auth] Sign-in failed:', code || 'unknown')
        setError(mapAuthErrorMessage(code))
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogleSignIn() {
    setMessage('')
    setError('')
    const services = getFirebaseServices()
    if (!services) {
      setError('Firebase belum terhubung. Lengkapi konfigurasi proyek sebelum menggunakan autentikasi.')
      return
    }

    setBusy(true)
    try {
      let signedInUser: User
      try {
        const provider = new GoogleAuthProvider()
        provider.setCustomParameters({ prompt: 'select_account' })
        const credential = await signInWithPopup(services.auth, provider)
        signedInUser = credential.user
      } catch (caught) {
        const code = extractFirebaseErrorCode(caught)
        console.warn('[eduverse-auth] Google sign-in failed:', code || 'unknown')
        setError(mapAuthErrorMessage(code))
        return
      }

      try {
        await syncUserProfile(services.db, signedInUser, undefined, { updateExisting: true })
        setPendingProfileUser(null)
      } catch (caught) {
        const code = extractFirebaseErrorCode(caught)
        console.warn('[eduverse-auth] Google Firestore profile sync failed:', code || 'unknown')
        setPendingProfileUser(signedInUser)
        setError(mapFirestoreProfileErrorMessage(code))
      }
    } finally {
      setBusy(false)
    }
  }

  const heading = mode === 'register' ? 'Buat akun EDUVERSE' : mode === 'reset' ? 'Pulihkan kata sandi' : 'Selamat datang kembali'
  const submitLabel = mode === 'register' ? 'Buat akun' : mode === 'reset' ? 'Kirim instruksi' : 'Masuk ke workspace'

  return (
    <main className="auth-layout">
      <section className="auth-story" aria-label="Tentang EDUVERSE">
        <a className="brand-lockup brand-lockup-light" href="/" aria-label="EDUVERSE beranda">
          <span className="brand-mark"><BookOpenCheck aria-hidden="true" /></span>
          <span>EDUVERSE</span>
        </a>
        <div className="story-copy">
          <p className="eyebrow eyebrow-light"><Sparkles aria-hidden="true" /> Ruang kerja pendidikan terpadu</p>
          <h1>Lebih banyak waktu untuk hal yang paling penting.</h1>
          <p className="story-description">Akademik, pembelajaran, dan komunikasi sekolah bertemu dalam satu ruang yang teratur dan aman.</p>
          <div className="story-points">
            <div><span className="story-point-icon"><BookOpenCheck aria-hidden="true" /></span><span><strong>Alur sekolah yang terhubung</strong><small>Dari kelas hingga komunikasi keluarga.</small></span></div>
            <div><span className="story-point-icon"><ShieldCheck aria-hidden="true" /></span><span><strong>Akses berdasarkan peran</strong><small>Informasi hanya untuk pihak berwenang.</small></span></div>
          </div>
        </div>
        <p className="story-footer">Dibangun untuk komunitas pendidikan Indonesia</p>
        <div className="story-orbit story-orbit-one" aria-hidden="true" />
        <div className="story-orbit story-orbit-two" aria-hidden="true" />
      </section>

      <section className="auth-panel">
        <div className="auth-panel-inner">
          <a className="brand-lockup brand-lockup-mobile" href="/" aria-label="EDUVERSE beranda">
            <span className="brand-mark"><BookOpenCheck aria-hidden="true" /></span><span>EDUVERSE</span>
          </a>
          <div className="auth-heading">
            <p className="eyebrow">WORKSPACE SEKOLAH</p>
            <h2>{heading}</h2>
            <p>{mode === 'register' ? 'Mulai dengan akun pribadi. Akses sekolah diberikan setelah verifikasi dan persetujuan.' : mode === 'reset' ? 'Masukkan email akun untuk menerima instruksi pemulihan.' : 'Masuk menggunakan akun sekolah Anda.'}</p>
          </div>

          {!firebaseReady && (
            <div className="setup-notice" role="status">
              <span className="notice-icon"><ShieldCheck aria-hidden="true" /></span>
              <div><strong>Firebase belum dikonfigurasi</strong><p>Autentikasi dan data sekolah tetap nonaktif sampai variabel proyek Firebase ditambahkan. Tidak ada akun atau data contoh yang digunakan.</p><a href="https://firebase.google.com/docs/web/setup" target="_blank" rel="noreferrer">Panduan Firebase Web <ArrowRight aria-hidden="true" /></a><small className="setup-variables">NEXT_PUBLIC_FIREBASE_API_KEY · AUTH_DOMAIN · PROJECT_ID · STORAGE_BUCKET · MESSAGING_SENDER_ID · APP_ID</small></div>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && <label className="field"><span>Nama lengkap</span><input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} placeholder="Nama Anda" /></label>}
            <label className="field"><span>Email</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="nama@sekolah.id" /></label>
            {mode !== 'reset' && <label className="field"><span>Kata sandi</span><input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={mode === 'register' ? 10 : 1} placeholder={mode === 'register' ? 'Minimal 10 karakter' : 'Masukkan kata sandi'} /></label>}
            {mode === 'login' && <button className="text-action forgot-action" type="button" onClick={() => { setMode('reset'); setMessage(''); setError('') }}>Lupa kata sandi?</button>}
            {error && <p className="form-feedback form-feedback-error" role="alert">{error}</p>}
            {message && <p className="form-feedback form-feedback-success" role="status">{message}</p>}
            {pendingProfileUser && (
              <button className="secondary-action auth-submit" type="button" onClick={handleRetryProfileSync} disabled={busy}>
                <RefreshCw aria-hidden="true" />
                <span>Coba simpan profil lagi</span>
              </button>
            )}
            <button className="primary-action auth-submit" type="submit" disabled={busy || !firebaseReady}>
              <span>{busy ? 'Memproses…' : submitLabel}</span><ArrowRight aria-hidden="true" />
            </button>
            {mode !== 'reset' && (
              <button className="secondary-action auth-submit" type="button" onClick={handleGoogleSignIn} disabled={busy || !firebaseReady}>
                <span>Masuk dengan Google</span>
              </button>
            )}
          </form>

          <div className="auth-switch">
            {mode === 'login' ? <span>Belum memiliki akun?</span> : <span>Sudah memiliki akun?</span>}
            <button className="text-action" type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setMessage('') }}>{mode === 'login' ? 'Buat akun' : 'Masuk'}</button>
          </div>
          {mode === 'reset' && <button className="back-link" type="button" onClick={() => { setMode('login'); setError(''); setMessage('') }}>Kembali ke halaman masuk</button>}
          <p className="auth-legal">Dengan melanjutkan, Anda menyetujui penggunaan EDUVERSE sesuai kebijakan sekolah dan ketentuan privasi yang berlaku.</p>
        </div>
        <div className="auth-panel-bottom"><span>EDUVERSE</span><span>Platform operasional sekolah</span></div>
      </section>
    </main>
  )
}
