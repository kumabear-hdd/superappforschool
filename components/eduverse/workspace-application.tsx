'use client'

import { useState, type FormEvent } from 'react'
import type { User } from 'firebase/auth'
import { ArrowRight, Building2, LogOut, Send } from 'lucide-react'
import { submitSchoolApplication } from '@/lib/firebase/operations'

const fields = [
  { name: 'contactName', label: 'Nama kontak', required: true },
  { name: 'institutionName', label: 'Nama institusi', required: true },

  { name: 'institutionType', label: 'Jenis institusi', required: true, options: ['SD', 'SMP', 'SMA', 'SMK', 'Madrasah', 'Lainnya'] },
  { name: 'schoolIdentificationNumber', label: 'NPSN (jika tersedia)' },
  { name: 'contactPhone', label: 'Nomor telepon kontak', required: true },
  { name: 'province', label: 'Provinsi', required: true },
  { name: 'city', label: 'Kota / kabupaten', required: true },
  { name: 'address', label: 'Alamat sekolah', required: true },
  { name: 'requestedPlan', label: 'Paket yang diminati', required: true, options: ['Starter', 'Professional', 'Enterprise'] },
]

export function WorkspaceApplication({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [values, setValues] = useState<Record<string, string>>({ contactEmail: user.email ?? '', contactName: user.displayName ?? '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await submitSchoolApplication({ ...values, contactEmail: user.email ?? '' })
      setSubmitted(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Pengajuan belum dapat dikirim. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="application-page">
      <header className="application-topbar"><a className="brand-lockup" href="/"><span className="brand-mark"><Building2 aria-hidden="true" /></span><span>EDUVERSE</span></a><button className="quiet-action" onClick={onSignOut}><LogOut aria-hidden="true" /> Keluar</button></header>
      <section className="application-layout">
        <div className="application-intro"><p className="eyebrow">PENDAFTARAN INSTITUSI</p><h1>Mulai workspace sekolah Anda.</h1><p>Pengajuan akan ditinjau oleh tim platform. Workspace baru hanya dibuat setelah persetujuan, dan akses pemilik harus diverifikasi secara terpisah.</p><div className="application-assurance"><span><Building2 aria-hidden="true" /></span><div><strong>Satu akun, akses sesuai peran</strong><small>{user.email} telah terverifikasi.</small></div></div></div>
        <div className="application-card">
          {submitted ? <div className="application-success"><span className="success-mark"><Send aria-hidden="true" /></span><p className="eyebrow">PENGAJUAN TERKIRIM</p><h2>Terima kasih.</h2><p>Pengajuan sekolah telah diterima untuk ditinjau. EDUVERSE tidak membuat workspace atau memberikan peran administrator sebelum proses persetujuan selesai.</p><button className="secondary-action" onClick={onSignOut}>Keluar dengan aman</button></div> : <>
            <div className="application-card-heading"><h2>Informasi sekolah</h2><p>Isi informasi institusi dan kontak yang dapat diverifikasi.</p></div>
            <form className="application-form" onSubmit={handleSubmit}>
              {fields.map((field) => <label className="field" key={field.name}><span>{field.label}{field.required && <b aria-hidden="true"> *</b>}</span>{'options' in field && field.options ? <select required={field.required} value={values[field.name] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}><option value="">Pilih salah satu</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select> : <input required={field.required} value={values[field.name] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))} />}</label>)}
              {error && <p className="form-feedback form-feedback-error" role="alert">{error}</p>}
              <button className="primary-action" disabled={busy}><span>{busy ? 'Mengirim pengajuan…' : 'Kirim untuk ditinjau'}</span><ArrowRight aria-hidden="true" /></button>
            </form>
          </>}
        </div>
      </section>
    </main>
  )
}
