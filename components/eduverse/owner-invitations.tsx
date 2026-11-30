'use client'

import { useState } from 'react'
import { ArrowRight, CheckCircle2, LoaderCircle, MailCheck, ShieldCheck } from 'lucide-react'
import { acceptOwnerInvitation, type WorkspaceInvitation } from '@/lib/firebase/operations'

export function OwnerInvitations({ invitations, onAccepted }: { invitations: WorkspaceInvitation[]; onAccepted: () => void }) {
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [accepted, setAccepted] = useState(false)

  async function accept(invitation: WorkspaceInvitation) {
    setBusyId(invitation.invitationId)
    setError('')
    try {
      await acceptOwnerInvitation({ schoolId: invitation.schoolId, invitationId: invitation.invitationId })
      setAccepted(true)
      onAccepted()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Undangan belum dapat diterima. Periksa akun dan masa berlaku undangan.')
    } finally {
      setBusyId('')
    }
  }

  if (accepted) return <main className="verification-screen"><section className="verification-card"><div className="brand-lockup"><span className="brand-mark"><ShieldCheck aria-hidden="true" /></span><span>EDUVERSE</span></div><span className="verification-icon"><CheckCircle2 aria-hidden="true" /></span><p className="eyebrow">AKSES DISETUJUI</p><h1>Workspace siap dibuka</h1><p className="verification-copy">Keanggotaan Anda berhasil diaktifkan. Workspace sedang dimuat ulang.</p></section></main>

  return <main className="verification-screen"><section className="verification-card"><div className="brand-lockup"><span className="brand-mark"><ShieldCheck aria-hidden="true" /></span><span>EDUVERSE</span></div><span className="verification-icon"><MailCheck aria-hidden="true" /></span><p className="eyebrow">UNDANGAN PEMILIK</p><h1>Anda diundang.</h1><p className="verification-copy">Akun terverifikasi <strong>{invitations[0]?.email}</strong> memiliki undangan untuk workspace berikut. Terima hanya jika Anda mengenali institusi ini.</p>{error && <p className="form-feedback form-feedback-error" role="alert">{error}</p>}<div className="invitation-list">{invitations.map((invitation) => <article className="invitation-item" key={invitation.invitationId}><span className="school-avatar"><ShieldCheck aria-hidden="true" /></span><div><strong>{invitation.schoolName}</strong><small>Peran pemilik sekolah · undangan terbatas waktu</small></div><button className="primary-action" onClick={() => accept(invitation)} disabled={Boolean(busyId)}>{busyId === invitation.invitationId ? <LoaderCircle className="button-spinner" aria-hidden="true" /> : <><span>Terima</span><ArrowRight aria-hidden="true" /></>}</button></article>)}</div><p className="invitation-security">Undangan diverifikasi ulang oleh server terhadap email akun Anda. Kode sekolah saja tidak memberikan akses.</p></section></main>
}
