'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, getRedirectResult, GoogleAuthProvider, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect, updateProfile, type User } from 'firebase/auth'
import { ArrowRight, BookOpenCheck, ExternalLink, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import { isPopupBlockedErrorCode, shouldFallbackToRedirectSignIn } from '@/lib/firebase/auth-flow'
import { buildAuthDiagnostic, extractFirebaseErrorCode, type AuthDiagnostic } from '@/lib/firebase/auth-messages'
import { getFirebaseServices } from '@/lib/firebase/client'
import { syncUserProfile } from '@/lib/firebase/user-profile'

type AuthMode = 'login' | 'register' | 'reset'

function logSafeAuthDiagnostic(diagnostic: AuthDiagnostic) {
  console.warn('[eduverse-auth] Failure diagnostic:', {
    stage: diagnostic.stage,
    errorCode: diagnostic.errorCode ?? 'none',
    errorSource: diagnostic.errorSource,
  })
}

export function AuthScreen({ firebaseReady }: { firebaseReady: boolean }) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [diagnostic, setDiagnostic] = useState<AuthDiagnostic | null>(null)
  const [pendingProfileUser, setPendingProfileUser] = useState<User | null>(null)
  const [popupFallbackUrl, setPopupFallbackUrl] = useState<string | null>(null)
  const [canTryRedirect, setCanTryRedirect] = useState(false)

  useEffect(() => {
    const services = getFirebaseServices()
    if (!services) return
    let active = true

    getRedirectResult(services.auth)
      .then(async (result) => {
        if (!active || !result?.user) return
        try {
          await syncUserProfile(services.db, result.user, undefined, { updateExisting: true })
          if (active) setPendingProfileUser(null)
        } catch (caught) {
          if (!active) return
          const profileDiagnostic = buildAuthDiagnostic('firestore-profile-sync', caught)
          logSafeAuthDiagnostic(profileDiagnostic)
          setPendingProfileUser(result.user)
          setDiagnostic(profileDiagnostic)
        }
      })
      .catch((caught) => {
        if (!active) return
        const redirectDiagnostic = buildAuthDiagnostic('auth-google-signin', caught)
        logSafeAuthDiagnostic(redirectDiagnostic)
        setDiagnostic(redirectDiagnostic)
      })

    return () => {
      active = false
    }
  }, [])

  function resolveFirebaseServices(): ReturnType<typeof getFirebaseServices> {
    try {
      const services = getFirebaseServices()
      if (!services) {
        const initDiagnostic: AuthDiagnostic = {
          stage: 'firebase-init',
          errorCode: null,
          errorSource: 'firebase-init',
          safeMessage: 'Firebase belum terhubung. Lengkapi konfigurasi proyek sebelum menggunakan autentikasi.',
        }
        logSafeAuthDiagnostic(initDiagnostic)
        setDiagnostic(initDiagnostic)
        return null
      }
      return services
    } catch (caught) {
      const initDiagnostic = buildAuthDiagnostic('firebase-init', caught)
      logSafeAuthDiagnostic(initDiagnostic)
      setDiagnostic(initDiagnostic)
      return null
    }
  }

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
        console.warn('[eduverse-auth] Non-fatal stage warning:', {
          stage: 'auth-profile-update',
          errorCode: code || 'none',
        })
      }
    }

    try {
      await syncUserProfile(services.db, authUser, preferredName)
      setPendingProfileUser(null)
    } catch (caught) {
      const profileDiagnostic = buildAuthDiagnostic('firestore-profile-sync', caught)
      logSafeAuthDiagnostic(profileDiagnostic)
      setPendingProfileUser(authUser)
      setDiagnostic(profileDiagnostic)
      return
    }

    try {
      await sendEmailVerification(authUser)
      setMessage('Akun berhasil dibuat. Periksa email Anda untuk memverifikasi alamat sebelum melanjutkan.')
    } catch (caught) {
      const verifyDiagnostic = buildAuthDiagnostic('email-verification', caught)
      logSafeAuthDiagnostic(verifyDiagnostic)
      setDiagnostic(verifyDiagnostic)
    }
  }

  async function handleRetryProfileSync() {
    setMessage('')
    setDiagnostic(null)
    const services = resolveFirebaseServices()
    if (!services) return

    const targetUser = pendingProfileUser ?? services.auth.currentUser ?? null
    if (!targetUser) {
      setDiagnostic({
        stage: 'firestore-profile-sync',
        errorCode: null,
        errorSource: 'runtime',
        safeMessage: 'Sesi autentikasi tidak tersedia untuk sinkronisasi profil.',
      })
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
    setDiagnostic(null)
    const services = resolveFirebaseServices()
    if (!services) return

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
            const signupDiagnostic = buildAuthDiagnostic('auth-signup', caught)
            logSafeAuthDiagnostic(signupDiagnostic)
            setDiagnostic(signupDiagnostic)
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
          const resetDiagnostic = buildAuthDiagnostic('auth-password-reset', caught)
          logSafeAuthDiagnostic(resetDiagnostic)
          setDiagnostic(resetDiagnostic)
        }
        return
      }

      try {
        await signInWithEmailAndPassword(services.auth, email.trim(), password)
      } catch (caught) {
        const signinDiagnostic = buildAuthDiagnostic('auth-signin', caught)
        logSafeAuthDiagnostic(signinDiagnostic)
        setDiagnostic(signinDiagnostic)
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogleSignIn() {
    setMessage('')
    setDiagnostic(null)
    setPopupFallbackUrl(null)
    setCanTryRedirect(false)
    const services = resolveFirebaseServices()
    if (!services) return

    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    const isEmbedded = typeof window !== 'undefined' && window.self !== window.top

    setBusy(true)
    try {
      let signedInUser: User
      try {
        const credential = await signInWithPopup(services.auth, provider)
        signedInUser = credential.user
      } catch (caught) {
        const code = extractFirebaseErrorCode(caught)
        if (shouldFallbackToRedirectSignIn(code, isEmbedded)) {
          try {
            setMessage('Pop-up diblokir browser. Mengalihkan ke halaman masuk Google…')
            await signInWithRedirect(services.auth, provider)
            return
          } catch (redirectCaught) {
            const redirectDiagnostic = buildAuthDiagnostic('auth-google-signin', redirectCaught)
            logSafeAuthDiagnostic(redirectDiagnostic)
            setDiagnostic(redirectDiagnostic)
            setMessage('')
            return
          }
        }

        const googleDiagnostic = buildAuthDiagnostic('auth-google-signin', caught)
        logSafeAuthDiagnostic(googleDiagnostic)
        setDiagnostic(googleDiagnostic)
        if (isPopupBlockedErrorCode(code)) {
          if (isEmbedded && typeof window !== 'undefined') {
            setPopupFallbackUrl(window.location.href)
          } else {
            setCanTryRedirect(true)
          }
        }
        return
      }

      try {
        await syncUserProfile(services.db, signedInUser, undefined, { updateExisting: true })
        setPendingProfileUser(null)
      } catch (caught) {
        const profileDiagnostic = buildAuthDiagnostic('firestore-profile-sync', caught)
        logSafeAuthDiagnostic(profileDiagnostic)
        setPendingProfileUser(signedInUser)
        setDiagnostic(profileDiagnostic)
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleGoogleRedirectSignIn() {
    setMessage('')
    setDiagnostic(null)
    const services = resolveFirebaseServices()
    if (!services) return

    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    setBusy(true)
    try {
      await signInWithRedirect(services.auth, provider)
    } catch (caught) {
      const redirectDiagnostic = buildAuthDiagnostic('auth-google-signin', caught)
      logSafeAuthDiagnostic(redirectDiagnostic)
      setDiagnostic(redirectDiagnostic)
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
            {mode === 'login' && <button className="text-action forgot-action" type="button" onClick={() => { setMode('reset'); setMessage(''); setDiagnostic(null) }}>Lupa kata sandi?</button>}
            {diagnostic && (
              <div className="form-feedback form-feedback-error form-diagnostic" role="alert">
                <dl className="form-diagnostic-meta">
                  <div><dt>stage</dt><dd><code>{diagnostic.stage}</code></dd></div>
                  <div><dt>errorCode</dt><dd><code>{diagnostic.errorCode ?? `tidak-tersedia (${diagnostic.errorSource})`}</code></dd></div>
                  <div><dt>safeMessage</dt><dd>{diagnostic.safeMessage}</dd></div>
                </dl>
              </div>
            )}
            {message && <p className="form-feedback form-feedback-success" role="status">{message}</p>}
            {pendingProfileUser && (
              <button className="secondary-action auth-submit" type="button" onClick={handleRetryProfileSync} disabled={busy}>
                <RefreshCw aria-hidden="true" />
                <span>Coba simpan profil lagi</span>
              </button>
            )}
            {popupFallbackUrl && (
              <a className="secondary-action auth-submit" href={popupFallbackUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden="true" />
                <span>Buka di tab baru untuk masuk Google</span>
              </a>
            )}
            {canTryRedirect && (
              <button className="secondary-action auth-submit" type="button" onClick={handleGoogleRedirectSignIn} disabled={busy}>
                <ExternalLink aria-hidden="true" />
                <span>Lanjutkan lewat halaman Google (tanpa pop-up)</span>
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
            <button className="text-action" type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setDiagnostic(null); setMessage('') }}>{mode === 'login' ? 'Buat akun' : 'Masuk'}</button>
          </div>
          {mode === 'reset' && <button className="back-link" type="button" onClick={() => { setMode('login'); setDiagnostic(null); setMessage('') }}>Kembali ke halaman masuk</button>}
          <p className="auth-legal">Dengan melanjutkan, Anda menyetujui penggunaan EDUVERSE sesuai kebijakan sekolah dan ketentuan privasi yang berlaku.</p>
        </div>
        <div className="auth-panel-bottom"><span>EDUVERSE</span><span>Platform operasional sekolah</span></div>
      </section>
    </main>
  )
}
