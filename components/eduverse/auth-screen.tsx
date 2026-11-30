'use client'

import { useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, updateProfile } from 'firebase/auth'
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { ArrowRight, BookOpenCheck, ShieldCheck, Sparkles } from 'lucide-react'
import { getFirebaseServices } from '@/lib/firebase/client'

type AuthMode = 'login' | 'register' | 'reset'

function authMessage(code: string) {
  const messages: Record<string, string> = {
    'auth/invalid-credential': 'Email atau kata sandi tidak sesuai.',
    'auth/email-already-in-use': 'Email ini sudah terdaftar. Silakan masuk.',
    'auth/weak-password': 'Gunakan kata sandi yang lebih kuat.',
    'auth/invalid-email': 'Format email belum benar.',
    'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi beberapa saat.',
    'auth/network-request-failed': 'Koneksi terganggu. Periksa jaringan lalu coba lagi.',
    'auth/user-not-found': 'Akun tidak ditemukan. Periksa email atau buat akun baru.',
  }
  return messages[code] ?? 'Permintaan belum berhasil. Periksa kembali data Anda dan coba lagi.'
}

export function AuthScreen({ firebaseReady }: { firebaseReady: boolean }) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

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
        const credential = await createUserWithEmailAndPassword(services.auth, email.trim(), password)
        await updateProfile(credential.user, { displayName: name.trim() })
        await setDoc(doc(services.db, 'users', credential.user.uid), {
          uid: credential.user.uid,
          fullName: name.trim(),
          email: email.trim().toLowerCase(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
        await sendEmailVerification(credential.user)
        setMessage('Akun berhasil dibuat. Periksa email Anda untuk memverifikasi alamat sebelum melanjutkan.')
        return
      }

      if (mode === 'reset') {
        await sendPasswordResetEmail(services.auth, email.trim())
        setMessage('Jika alamat email terdaftar, instruksi pemulihan kata sandi akan dikirim.')
        return
      }

      await signInWithEmailAndPassword(services.auth, email.trim(), password)
    } catch (caught) {
      const code = typeof caught === 'object' && caught && 'code' in caught ? String(caught.code) : ''
      setError(authMessage(code))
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
            <button className="primary-action auth-submit" type="submit" disabled={busy || !firebaseReady}>
              <span>{busy ? 'Memproses…' : submitLabel}</span><ArrowRight aria-hidden="true" />
            </button>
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
