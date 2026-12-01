'use client'

import { useEffect, useState } from 'react'
import { onIdTokenChanged, reload, sendEmailVerification, signOut, type User } from 'firebase/auth'
import useSWR from 'swr'
import { AlertCircle, BookOpenCheck, LoaderCircle, LogOut, MailCheck, RefreshCw } from 'lucide-react'
import { AuthScreen } from './auth-screen'
import { AppShell } from './app-shell'
import { WorkspaceApplication } from './workspace-application'
import { PlatformConsole } from './platform-console'
import { OwnerInvitations } from './owner-invitations'
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase/client'
import { extractFirebaseErrorCode, mapFirestoreProfileErrorMessage } from '@/lib/firebase/auth-messages'
import { getWorkspacesSwrKey } from '@/lib/firebase/workspace-state'
import { syncUserProfile } from '@/lib/firebase/user-profile'
import { getMySchools } from '@/lib/firebase/operations'

export function EduverseApp() {
  const [user, setUser] = useState<User | null>(null)
  const [emailVerified, setEmailVerified] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const configured = isFirebaseConfigured()
  const swrKey = getWorkspacesSwrKey(user?.uid, emailVerified)
  const { data: workspaces, error, isLoading, mutate } = useSWR(swrKey, getMySchools, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })
  const [verificationMessage, setVerificationMessage] = useState('')
  const [verificationError, setVerificationError] = useState('')
  const [profileSyncError, setProfileSyncError] = useState('')
  const [profileSyncBusy, setProfileSyncBusy] = useState(false)
  const currentUid = user?.uid ?? ''

  useEffect(() => {
    const services = getFirebaseServices()
    if (!services) {
      setAuthReady(true)
      return
    }
    return onIdTokenChanged(services.auth, (nextUser) => {
      setUser(nextUser)
      setEmailVerified(Boolean(nextUser?.emailVerified))
      setAuthReady(true)
      if (!nextUser) setProfileSyncError('')
    })
  }, [])

  useEffect(() => {
    if (!currentUid) return
    const services = getFirebaseServices()
    const currentUser = services?.auth.currentUser
    if (!services || !currentUser || currentUser.uid !== currentUid) return

    let active = true
    syncUserProfile(services.db, currentUser)
      .then(() => {
        if (active) setProfileSyncError('')
      })
      .catch((caught) => {
        const code = extractFirebaseErrorCode(caught)
        console.warn('[eduverse-auth] Background profile sync failed:', code || 'unknown')
        if (active) setProfileSyncError(mapFirestoreProfileErrorMessage(code))
      })

    return () => {
      active = false
    }
  }, [currentUid])

  async function refreshVerification() {
    setVerificationMessage('')
    setVerificationError('')
    const services = getFirebaseServices()
    if (!services || !user) return
    try {
      await reload(user)
      await services.auth.currentUser?.getIdToken(true)
      const currentUser = services.auth.currentUser
      setUser(currentUser)
      setEmailVerified(Boolean(currentUser?.emailVerified))
      if (currentUser?.emailVerified) setVerificationMessage('Email terverifikasi. Workspace sedang dimuat.')
    } catch {
      setVerificationError('Status verifikasi belum dapat diperbarui. Periksa koneksi dan coba lagi.')
    }
  }

  async function resendVerification() {
    setVerificationMessage('')
    setVerificationError('')
    try {
      const currentUser = getFirebaseServices()?.auth.currentUser
      if (!currentUser) return
      await sendEmailVerification(currentUser)
      setVerificationMessage('Email verifikasi baru telah diminta. Periksa kotak masuk dan folder spam.')
    } catch {
      setVerificationError('Email verifikasi belum dapat dikirim. Coba lagi beberapa saat.')
    }
  }

  async function retryProfileSync() {
    const services = getFirebaseServices()
    const currentUser = services?.auth.currentUser
    if (!services || !currentUser) return
    setProfileSyncBusy(true)
    setProfileSyncError('')
    try {
      await syncUserProfile(services.db, currentUser)
      setVerificationMessage('Profil pengguna berhasil disinkronkan.')
    } catch (caught) {
      const code = extractFirebaseErrorCode(caught)
      console.warn('[eduverse-auth] Profile sync retry failed:', code || 'unknown')
      setProfileSyncError(mapFirestoreProfileErrorMessage(code))
    } finally {
      setProfileSyncBusy(false)
    }
  }

  async function handleSignOut() {
    await signOut(getFirebaseServices()!.auth)
    setUser(null)
    setEmailVerified(false)
    setVerificationMessage('')
    setProfileSyncError('')
    mutate(undefined, { revalidate: false })
  }

  if (!authReady) return <LoadingState label="Menyiapkan sesi EDUVERSE" />
  if (!user) return <AuthScreen firebaseReady={configured} />

  if (!emailVerified) {
    return (
      <main className="verification-screen">
        <section className="verification-card">
          <div className="brand-lockup"><span className="brand-mark"><BookOpenCheck aria-hidden="true" /></span><span>EDUVERSE</span></div>
          <span className="verification-icon"><MailCheck aria-hidden="true" /></span>
          <p className="eyebrow">SATU LANGKAH LAGI</p>
          <h1>Verifikasi email Anda</h1>
          <p className="verification-copy">Tautan verifikasi dikirim ke <strong>{user.email}</strong>. Verifikasi diperlukan sebelum mengajukan atau membuka workspace sekolah.</p>
          {profileSyncError && <p className="form-feedback form-feedback-error" role="alert">{profileSyncError}</p>}
          {verificationError && <p className="form-feedback form-feedback-error" role="alert">{verificationError}</p>}
          {verificationMessage && <p className="form-feedback form-feedback-success" role="status">{verificationMessage}</p>}
          {profileSyncError && (
            <button className="secondary-action verification-secondary" onClick={retryProfileSync} disabled={profileSyncBusy}>
              {profileSyncBusy ? 'Menyinkronkan profil…' : 'Coba simpan profil lagi'}
            </button>
          )}
          <button className="primary-action" onClick={refreshVerification}><span>Saya sudah verifikasi</span><RefreshCw aria-hidden="true" /></button>
          <button className="secondary-action verification-secondary" onClick={resendVerification}>Kirim ulang email verifikasi</button>
          <button className="back-link" onClick={handleSignOut}><LogOut aria-hidden="true" /> Keluar dari akun</button>
        </section>
      </main>
    )
  }

  if (error && !workspaces) {
    const status = typeof error === 'object' && error && 'status' in error ? Number((error as { status?: unknown }).status) : undefined
    const errorMessage = error instanceof Error && error.message
      ? error.message
      : 'Layanan workspace belum tersedia. Periksa koneksi dan coba lagi.'
    const description = status === 401
      ? `${errorMessage} Pastikan konfigurasi proyek Firebase klien dan server cocok, lalu coba muat ulang atau masuk kembali.`
      : errorMessage

    return (
      <main className="verification-screen"><section className="verification-card">
        <div className="brand-lockup"><span className="brand-mark"><BookOpenCheck aria-hidden="true" /></span><span>EDUVERSE</span></div>
        <span className="verification-icon verification-icon-warning"><AlertCircle aria-hidden="true" /></span><p className="eyebrow">WORKSPACE</p><h1>Belum dapat memuat sekolah</h1>
        <p className="verification-copy">{description}</p>
        <button className="primary-action" onClick={() => mutate()}><span>Coba lagi</span><RefreshCw aria-hidden="true" /></button>
        <button className="back-link" onClick={handleSignOut}><LogOut aria-hidden="true" /> Keluar dari akun</button>
      </section></main>
    )
  }

  if (isLoading || !workspaces) return <LoadingState label="Memeriksa keanggotaan sekolah" />

  if (workspaces?.isPlatformAdmin && workspaces.schools.length === 0) return <PlatformConsole onSignOut={handleSignOut} />
  if (!workspaces?.schools.length && workspaces?.invitations.length) return <OwnerInvitations invitations={workspaces.invitations} onAccepted={() => mutate()} />
  if (!workspaces?.schools.length) return <WorkspaceApplication user={user} onSignOut={handleSignOut} />

  return <AppShell user={user} schools={workspaces.schools} isPlatformAdmin={workspaces.isPlatformAdmin} onSignOut={handleSignOut} />
}

function LoadingState({ label }: { label: string }) {
  return <main className="loading-screen"><div className="brand-lockup"><span className="brand-mark"><BookOpenCheck aria-hidden="true" /></span><span>EDUVERSE</span></div><LoaderCircle className="loading-spinner" aria-hidden="true" /><p>{label}</p><span className="sr-only">Memuat</span></main>
}
