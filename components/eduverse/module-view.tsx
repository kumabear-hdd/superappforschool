'use client'

import { useMemo, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Archive, Check, CircleAlert, LoaderCircle, Plus, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { archiveSchoolRecord, createSchoolRecord, listSchoolRecords } from '@/lib/firebase/operations'
import type { ModuleDefinition } from '@/lib/modules'

type SchoolRecord = Record<string, unknown> & { id: string }

export function ModuleView({ module, schoolId, permissions }: { module: ModuleDefinition; schoolId: string; permissions: string[] }) {
  const key = ['school-records', schoolId, module.collection]
  const { data = [], error, isLoading, mutate } = useSWR<SchoolRecord[]>(key, ([, id, collectionName]) => listSchoolRecords(String(id), String(collectionName)) as Promise<SchoolRecord[]>, { shouldRetryOnError: false })
  const [searchTerm, setSearchTerm] = useState('')
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')
  const [values, setValues] = useState<Record<string, string>>({})
  const [archiveTarget, setArchiveTarget] = useState<string | null>(null)
  const canCreate = permissions.includes(`${module.collection}.create`) && !module.readOnly
  const canArchive = permissions.includes(`${module.collection}.archive`)

  const filteredRecords = useMemo(() => {
    const term = searchTerm.trim().toLocaleLowerCase('id-ID')
    if (!term) return data.filter((record) => !record.archivedAt)
    return data.filter((record) => !record.archivedAt && module.columns.some((column) => String(record[column] ?? '').toLocaleLowerCase('id-ID').includes(term)))
  }, [data, module.columns, searchTerm])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFailure('')
    setNotice('')
    const missingField = module.fields.find((field) => field.required && !values[field.name]?.trim())
    if (missingField) {
      setFailure(`${missingField.label} wajib diisi.`)
      return
    }
    const dateFields = module.fields.filter((field) => field.type === 'date' && values[field.name])
    if (dateFields.some((field) => Number.isNaN(Date.parse(values[field.name])))) {
      setFailure('Periksa kembali format tanggal yang dimasukkan.')
      return
    }

    setBusy(true)
    try {
      await createSchoolRecord({ schoolId, collection: module.collection, data: values })
      setValues({})
      setCreating(false)
      setNotice(`${module.singular} berhasil disimpan.`)
      await mutate()
    } catch (caught) {
      setFailure(caught instanceof Error ? caught.message : 'Data belum dapat disimpan. Periksa izin dan koneksi.')
    } finally {
      setBusy(false)
    }
  }

  async function handleArchive(recordId: string) {
    setBusy(true)
    setFailure('')
    setNotice('')
    try {
      await archiveSchoolRecord({ schoolId, collection: module.collection, recordId, reason: 'Diarsipkan melalui workspace sekolah' })
      setArchiveTarget(null)
      setNotice('Data diarsipkan. Riwayat tetap tersimpan untuk audit.')
      await mutate()
    } catch (caught) {
      setFailure(caught instanceof Error ? caught.message : 'Data belum dapat diarsipkan.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="module-page">
      <div className="module-heading-row"><div><p className="eyebrow">{module.group.toLocaleUpperCase('id-ID')}</p><h2>{module.label}</h2><p>{module.description}</p></div>{canCreate && <Button onClick={() => { setCreating((current) => !current); setFailure(''); setNotice('') }}><Plus data-icon="inline-start" />{creating ? 'Tutup formulir' : `Tambah ${module.singular.toLocaleLowerCase('id-ID')}`}</Button>}</div>

      {notice && <p className="form-feedback form-feedback-success" role="status"><Check aria-hidden="true" />{notice}</p>}
      {failure && <p className="form-feedback form-feedback-error" role="alert"><CircleAlert aria-hidden="true" />{failure}</p>}

      {creating && <form className="record-form surface-card" onSubmit={handleCreate}>
        <div className="record-form-heading"><div><span className="eyebrow">FORMULIR BARU</span><h3>Tambah {module.singular.toLocaleLowerCase('id-ID')}</h3></div><button className="icon-action" type="button" aria-label="Tutup formulir" onClick={() => setCreating(false)}><X aria-hidden="true" /></button></div>
        <div className="record-form-grid">{module.fields.map((field) => <label className={`field ${field.type === 'textarea' ? 'field-wide' : ''}`} key={field.name}><span>{field.label}{field.required && <b aria-hidden="true"> *</b>}</span>{field.type === 'textarea' ? <textarea value={values[field.name] ?? ''} required={field.required} rows={3} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))} /> : field.type === 'select' ? <select value={values[field.name] ?? ''} required={field.required} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}><option value="">Pilih…</option>{field.options?.map((option) => <option key={option}>{option}</option>)}</select> : <input type={field.type ?? 'text'} value={values[field.name] ?? ''} required={field.required} placeholder={field.placeholder} maxLength={field.type === 'email' ? 254 : 200} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))} />}</label>)}</div>
        <div className="record-form-footer"><p>Data disimpan pada workspace sekolah aktif dan dicatat dengan identitas pengguna.</p><Button type="submit" disabled={busy}>{busy ? <LoaderCircle className="button-spinner" aria-hidden="true" /> : <Check data-icon="inline-start" />}{busy ? 'Menyimpan…' : 'Simpan data'}</Button></div>
      </form>}

      <section className="surface-card records-card">
        <div className="records-toolbar"><div><h3>Daftar {module.label.toLocaleLowerCase('id-ID')}</h3><p>{data.length ? `${filteredRecords.length} dari ${data.length} data terbaru` : 'Data terbaru dari workspace sekolah'}</p></div><label className="search-box"><Search aria-hidden="true" /><span className="sr-only">Cari {module.label.toLocaleLowerCase('id-ID')}</span><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Cari data…" /></label></div>
        {isLoading ? <div className="records-state"><LoaderCircle className="loading-spinner" aria-hidden="true" /><span>Memuat data yang diizinkan…</span></div> : error ? <div className="records-state records-state-error"><CircleAlert aria-hidden="true" /><div><strong>Data belum dapat dimuat</strong><p>Periksa izin Firestore, indeks, dan koneksi Firebase.</p><button className="text-action" onClick={() => mutate()}>Coba lagi</button></div></div> : filteredRecords.length ? <div className="table-scroll"><table className="data-table"><thead><tr>{module.columns.map((column) => <th key={column}>{module.fields.find((field) => field.name === column)?.label ?? column.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase())}</th>)}{canArchive && <th><span className="sr-only">Tindakan</span></th>}</tr></thead><tbody>{filteredRecords.map((record) => <tr key={record.id}>{module.columns.map((column) => <td key={column}>{formatCell(record[column])}</td>)}{canArchive && <td className="table-action-cell">{archiveTarget === record.id ? <span className="archive-confirm"><span>Arsipkan?</span><button onClick={() => handleArchive(record.id)} disabled={busy}>Ya</button><button onClick={() => setArchiveTarget(null)} aria-label="Batalkan pengarsipan"><X aria-hidden="true" /></button></span> : <button className="icon-action" aria-label={`Arsipkan ${String(record[module.columns[0]] ?? module.singular)}`} onClick={() => setArchiveTarget(record.id)}><Archive aria-hidden="true" /></button>}</td>}</tr>)}</tbody></table></div> : <div className="records-empty"><span className="empty-art"><Search aria-hidden="true" /></span><strong>{searchTerm ? 'Data tidak ditemukan' : `Belum ada ${module.label.toLocaleLowerCase('id-ID')}`}</strong><p>{searchTerm ? 'Ubah kata kunci pencarian dan coba lagi.' : canCreate ? `Tambahkan ${module.singular.toLocaleLowerCase('id-ID')} pertama untuk mulai mengisi workspace.` : 'Data akan muncul saat tersedia dan peran Anda diizinkan untuk melihatnya.'}</p>{!searchTerm && canCreate && <Button variant="outline" onClick={() => setCreating(true)}><Plus data-icon="inline-start" />Tambah data</Button>}</div>}
        {data.length === 50 && <p className="records-limit-note">Menampilkan 50 data terbaru. Gunakan pencarian atau filter untuk mempersempit daftar.</p>}
      </section>
    </div>
  )
}

function formatCell(value: unknown) {
  if (value === null || value === undefined || value === '') return <span className="cell-empty">—</span>
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(value.toDate())
  if (typeof value === 'object') return '—'
  return String(value)
}
