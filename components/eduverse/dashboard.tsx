'use client'

import useSWR from 'swr'
import { ArrowUpRight, BookOpen, CalendarCheck2, CircleAlert, GraduationCap, LoaderCircle, Megaphone, Users, type LucideIcon } from 'lucide-react'
import { getDashboardSummary } from '@/lib/firebase/operations'
import type { ModuleDefinition } from '@/lib/modules'

type DashboardProps = {
  schoolId: string
  schoolName: string
  memberName: string
  permissions: string[]
  availableModules: ModuleDefinition[]
  onNavigate: (id: string) => void
}

const metricIcons: Record<string, LucideIcon> = {
  students: GraduationCap,
  classes: BookOpen,
  teachers: Users,
  attendance: CalendarCheck2,
}

export function Dashboard({ schoolId, schoolName, memberName, permissions, availableModules, onNavigate }: DashboardProps) {
  const { data, error, isLoading, mutate } = useSWR(['dashboard', schoolId], ([, id]) => getDashboardSummary(id), { shouldRetryOnError: false })
  const firstName = memberName.trim().split(/\s+/)[0] || 'Selamat datang'
  const dateLabel = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
  const metrics = data?.metrics ?? []

  return (
    <div className="dashboard-page">
      <section className="welcome-band">
        <div><p className="eyebrow">{dateLabel}</p><h2>Selamat pagi, {firstName}.</h2><p>Berikut ringkasan terbaru dari workspace {schoolName}.</p></div>
        <div className="welcome-symbol" aria-hidden="true"><BookOpen /></div>
      </section>

      {error && <div className="inline-alert" role="alert"><CircleAlert aria-hidden="true" /><div><strong>Ringkasan belum tersedia</strong><p>Periksa izin keanggotaan dan konfigurasi Cloud Functions. Data tidak diganti dengan contoh.</p></div><button className="text-action" onClick={() => mutate()}>Coba lagi</button></div>}

      <div className="section-heading"><div><p className="eyebrow">PANTAU HARI INI</p><h3>Ringkasan sekolah</h3></div><span className="live-indicator"><span /> Data workspace</span></div>
      <div className="metric-grid">
        {isLoading ? <div className="metric-loading"><LoaderCircle className="loading-spinner" aria-hidden="true" />Memuat ringkasan sekolah…</div> : metrics.length ? metrics.map((metric) => {
          const Icon = metricIcons[metric.key] ?? ArrowUpRight
          return <article className="metric-card" key={metric.key}><span className="metric-icon"><Icon aria-hidden="true" /></span><p>{metric.label}</p><strong>{new Intl.NumberFormat('id-ID').format(metric.value)}</strong><small>Data terotorisasi</small></article>
        }) : !error ? <div className="metric-empty"><span className="metric-icon"><CalendarCheck2 aria-hidden="true" /></span><div><strong>Ringkasan menunggu akses data</strong><p>Angka hanya muncul untuk data yang dapat dibaca oleh peran Anda.</p></div></div> : null}
      </div>

      <div className="dashboard-lower-grid">
        <section className="surface-card announcements-card">
          <div className="card-heading"><div><span className="card-icon card-icon-green"><Megaphone aria-hidden="true" /></span><div><h3>Pengumuman terbaru</h3><p>Informasi yang tersedia untuk peran Anda</p></div></div>
            {permissions.includes('announcements.read') && <button className="text-action" onClick={() => onNavigate('announcements')}>Lihat semua <ArrowUpRight aria-hidden="true" /></button>}
          </div>
          {data?.announcements?.length ? <ul className="announcement-list">{data.announcements.map((announcement, index) => <li key={String(announcement.id ?? index)}><span className="announcement-dot" /><div><strong>{String(announcement.title ?? 'Pengumuman')}</strong><p>{String(announcement.body ?? '')}</p><small>{String(announcement.publishedAt ?? 'Terbit')}</small></div></li>)}</ul> : <div className="card-empty"><span className="empty-art"><Megaphone aria-hidden="true" /></span><strong>Belum ada pengumuman</strong><p>Pengumuman yang Anda boleh akses akan muncul di sini.</p></div>}
        </section>

        <section className="surface-card shortcuts-card">
          <div className="card-heading"><div><span className="card-icon card-icon-sand"><ArrowUpRight aria-hidden="true" /></span><div><h3>Akses cepat</h3><p>Buka area kerja yang tersedia</p></div></div></div>
          {availableModules.length ? <div className="shortcut-list">{availableModules.slice(0, 5).map((module) => <button className="shortcut-row" key={module.id} onClick={() => onNavigate(module.id)}><span>{module.label}</span><ArrowUpRight aria-hidden="true" /></button>)}</div> : <div className="card-empty"><strong>Belum ada modul aktif</strong><p>Hubungi administrator sekolah untuk meminta akses.</p></div>}
        </section>
      </div>

      <section className="privacy-note"><span><CircleAlert aria-hidden="true" /></span><p><strong>Privasi dan akses</strong> — ringkasan ini mengikuti izin akun Anda. Data sensitif tidak ditampilkan kecuali peran Anda secara khusus mengizinkannya.</p></section>
    </div>
  )
}
