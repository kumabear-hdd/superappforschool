'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { ArrowUpRight, Building2, Check, CircleAlert, LoaderCircle, LogOut, ShieldCheck, X } from 'lucide-react'
import { listPlatformOverview, reviewSchoolApplication } from '@/lib/firebase/operations'

export function PlatformConsole({ onSignOut, embedded = false }: { onSignOut: () => void; embedded?: boolean }) {
  const { data, error, isLoading, mutate } = useSWR('platform-overview', listPlatformOverview, { shouldRetryOnError: false })
  const [busyId, setBusyId] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [failure, setFailure] = useState('')

  async function decide(applicationId: string, decision: 'approve' | 'reject') {
    setBusyId(applicationId)
    setFailure('')
    setMessage('')
    try {
      await reviewSchoolApplication({ applicationId, decision, notes: notes[applicationId] ?? '' })
      setMessage(decision === 'approve' ? 'Pengajuan disetujui. Workspace dan undangan pemilik telah dibuat.' : 'Pengajuan ditolak dan catatan peninjauan disimpan.')
      await mutate()
    } catch (caught) {
      setFailure(caught instanceof Error ? caught.message : 'Tindakan belum dapat diselesaikan.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className={`platform-page ${embedded ? 'platform-page-embedded' : ''}`}>
      {!embedded && <header className="platform-topbar"><a className="brand-lockup" href="/"><span className="brand-mark"><ShieldCheck aria-hidden="true" /></span><span>EDUVERSE <small>PLATFORM</small></span></a><button className="quiet-action" onClick={onSignOut}><LogOut aria-hidden="true" /> Keluar</button></header>}
      <div className={`platform-content ${embedded ? 'platform-content-embedded' : ''}`}>
        <div className="module-heading-row"><div><p className="eyebrow">KONSOL TERPISAH</p><h1>Administrasi platform</h1><p>Tinjau pendaftaran institusi. Semua keputusan divalidasi kembali oleh Cloud Functions.</p></div><span className="platform-badge"><ShieldCheck aria-hidden="true" /> Super Admin</span></div>
        {message && <p className="form-feedback form-feedback-success" role="status"><Check aria-hidden="true" />{message}</p>}
        {failure && <p className="form-feedback form-feedback-error" role="alert"><CircleAlert aria-hidden="true" />{failure}</p>}
        {error && <div className="inline-alert" role="alert"><CircleAlert aria-hidden="true" /><div><strong>Konsol belum tersedia</strong><p>Pastikan akun memiliki peran platform super admin di dokumen platform_users.</p></div><button className="text-action" onClick={() => mutate()}>Coba lagi</button></div>}
        <div className="platform-stat-grid">{[['Total sekolah', data?.totals.schools], ['Sekolah aktif', data?.totals.active], ['Pengajuan menunggu', data?.totals.pending]].map(([label, value]) => <article className="metric-card" key={String(label)}><span className="metric-icon"><Building2 aria-hidden="true" /></span><p>{label}</p><strong>{isLoading ? '—' : new Intl.NumberFormat('id-ID').format(Number(value ?? 0))}</strong><small>Data agregat platform</small></article>)}</div>
        <section className="surface-card platform-review-card"><div className="records-toolbar"><div><h2>Pengajuan sekolah</h2><p>Persetujuan membuat workspace dan undangan pemilik, bukan akun admin otomatis.</p></div><button className="text-action" onClick={() => mutate()}>Perbarui <ArrowUpRight aria-hidden="true" /></button></div>
          {isLoading ? <div className="records-state"><LoaderCircle className="loading-spinner" aria-hidden="true" />Memuat pengajuan…</div> : data?.applications?.length ? <div className="application-review-list">{data.applications.map((application) => {
            const id = String(application.id)
            return <article className="review-item" key={id}><div className="review-item-heading"><div><h3>{String(application.institutionName ?? 'Institusi')}</h3><p>{String(application.institutionType ?? 'Jenis institusi')} · {String(application.city ?? '')}, {String(application.province ?? '')}</p></div><span className="status-pill">{String(application.status ?? 'Pending')}</span></div><div className="review-details"><span>{String(application.contactEmail ?? '')}</span><span>{String(application.contactPhone ?? '')}</span><span>Paket: {String(application.requestedPlan ?? '—')}</span></div><label className="field"><span>Catatan peninjauan</span><textarea rows={2} value={notes[id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [id]: event.target.value }))} placeholder="Catatan untuk audit atau pemohon" /></label><div className="review-actions"><button className="secondary-action" onClick={() => decide(id, 'reject')} disabled={Boolean(busyId)}><X aria-hidden="true" /> Tolak</button><button className="primary-action" onClick={() => decide(id, 'approve')} disabled={Boolean(busyId)}>{busyId === id ? <LoaderCircle className="button-spinner" aria-hidden="true" /> : <Check aria-hidden="true" />}<span>{busyId === id ? 'Memproses…' : 'Setujui & buat workspace'}</span></button></div></article>
          })}</div> : <div className="records-empty"><span className="empty-art"><Building2 aria-hidden="true" /></span><strong>Tidak ada pengajuan tertunda</strong><p>Pengajuan baru akan muncul di sini setelah dikirim oleh pemohon terverifikasi.</p></div>}
        </section>
      </div>
    </div>
  )
}
