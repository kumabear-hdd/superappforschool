'use client'

import { useState } from 'react'
import type { User } from 'firebase/auth'
import { Activity, Bell, BookOpenCheck, BookOpenText, CalendarCheck2, ChevronDown, ClipboardList, FileText, GraduationCap, LayoutDashboard, LogOut, Menu, MessageSquareText, School, ShieldCheck, Users, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Dashboard } from './dashboard'
import { ModuleView } from './module-view'
import { PlatformConsole } from './platform-console'
import { moduleGroups, modules, type ModuleDefinition } from '@/lib/modules'
import type { SchoolMembership } from '@/lib/firebase/operations'

type AppShellProps = {
  user: User
  schools: SchoolMembership[]
  isPlatformAdmin: boolean
  onSignOut: () => void
}

const moduleIcons: Record<string, LucideIcon> = {
  'academic-years': CalendarCheck2,
  classes: School,
  students: GraduationCap,
  teachers: Users,
  subjects: BookOpenText,
  schedules: Activity,
  attendance: ClipboardList,
  achievements: GraduationCap,
  extracurriculars: Users,
  discipline: ShieldCheck,
  counseling: ShieldCheck,
  assignments: BookOpenCheck,
  submissions: ClipboardList,
  announcements: Bell,
  messages: MessageSquareText,
  notifications: Bell,
  guardians: Users,
  'guardian-relationships': Users,
  staff: Users,
  documents: FileText,
}

const roleLabels: Record<string, string> = {
  school_owner: 'Pemilik sekolah',
  school_principal: 'Kepala sekolah',
  administrator: 'Administrator',
  homeroom_teacher: 'Wali kelas',
  teacher: 'Guru',
  student: 'Siswa',
  parent: 'Orang tua / wali',
  staff: 'Staf',
}

export function AppShell({ user, schools, isPlatformAdmin, onSignOut }: AppShellProps) {
  const [school, setSchool] = useState(schools[0])
  const [activeId, setActiveId] = useState('dashboard')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const permissions = school?.permissions ?? []
  const availableModules = modules.filter((module) => permissions.includes(module.permission))
  const activeModule = modules.find((module) => module.id === activeId)
  const activeTitle = activeId === 'dashboard' ? 'Dashboard' : activeId === 'platform' ? 'Konsol platform' : activeModule?.label ?? 'Workspace'

  function navigate(id: string) {
    setActiveId(id)
    setMobileNavOpen(false)
  }

  return (
    <div className={`workspace-layout ${mobileNavOpen ? 'workspace-nav-open' : ''}`}>
      {mobileNavOpen && <button className="mobile-nav-backdrop" aria-label="Tutup navigasi" onClick={() => setMobileNavOpen(false)} />}
      <aside className="workspace-sidebar" aria-label="Navigasi utama">
        <div className="sidebar-brand-row"><a className="brand-lockup" href="/" aria-label="EDUVERSE dashboard"><span className="brand-mark"><BookOpenCheck aria-hidden="true" /></span><span>EDUVERSE</span></a><button className="icon-action sidebar-close" aria-label="Tutup menu" onClick={() => setMobileNavOpen(false)}><X aria-hidden="true" /></button></div>
        <label className="school-switcher"><span className="school-avatar"><School aria-hidden="true" /></span><span className="school-switcher-text"><small>WORKSPACE</small><strong>{school?.schoolName ?? 'Sekolah'}</strong></span>{schools.length > 1 && <ChevronDown aria-hidden="true" />}<select aria-label="Pilih workspace sekolah" value={school?.schoolId ?? ''} onChange={(event) => { const nextSchool = schools.find((item) => item.schoolId === event.target.value); if (nextSchool) { setSchool(nextSchool); setActiveId('dashboard') } }} disabled={schools.length < 2}>{schools.map((item) => <option key={item.schoolId} value={item.schoolId}>{item.schoolName}</option>)}</select></label>
        <nav className="sidebar-nav">
          <button className={`nav-item ${activeId === 'dashboard' ? 'nav-item-active' : ''}`} onClick={() => navigate('dashboard')}><LayoutDashboard aria-hidden="true" /><span>Dashboard</span></button>
          {moduleGroups.map((group) => {
            const groupModules = availableModules.filter((module) => module.group === group)
            if (!groupModules.length) return null
            return <div className="nav-group" key={group}><p className="nav-group-label">{group}</p>{groupModules.map((module) => {
              const Icon = moduleIcons[module.id] ?? BookOpenText
              return <button className={`nav-item ${activeId === module.id ? 'nav-item-active' : ''}`} key={module.id} onClick={() => navigate(module.id)} aria-current={activeId === module.id ? 'page' : undefined}><Icon aria-hidden="true" /><span>{module.label}</span></button>
            })}</div>
          })}
          {isPlatformAdmin && <div className="nav-group"><p className="nav-group-label">PLATFORM</p><button className={`nav-item ${activeId === 'platform' ? 'nav-item-active' : ''}`} onClick={() => navigate('platform')}><ShieldCheck aria-hidden="true" /><span>Administrasi platform</span></button></div>}
        </nav>
        <div className="sidebar-bottom"><div className="sidebar-security"><span><ShieldCheck aria-hidden="true" /></span><div><strong>Akses terlindungi</strong><small>Workspace berbasis peran</small></div></div></div>
      </aside>

      <div className="workspace-main-column">
        <header className="workspace-topbar"><div className="topbar-left"><button className="icon-action mobile-menu-trigger" aria-label="Buka navigasi" onClick={() => setMobileNavOpen(true)}><Menu aria-hidden="true" /></button><div className="topbar-breadcrumb"><span>{school?.schoolName}</span><span className="breadcrumb-divider">/</span><strong>{activeTitle}</strong></div></div><div className="topbar-right"><span className="topbar-role">{roleLabels[school?.roleId ?? ''] ?? 'Anggota sekolah'}</span><span className="topbar-divider" /><div className="user-menu"><span className="user-avatar">{(user.displayName ?? user.email ?? 'U').slice(0, 1).toLocaleUpperCase('id-ID')}</span><span className="user-menu-name"><strong>{user.displayName || 'Pengguna EDUVERSE'}</strong><small>{user.email}</small></span></div><button className="icon-action topbar-signout" aria-label="Keluar" title="Keluar" onClick={onSignOut}><LogOut aria-hidden="true" /></button></div></header>
        <main className="workspace-content">
          {activeId === 'dashboard' && school && <Dashboard schoolId={school.schoolId} schoolName={school.schoolName} memberName={user.displayName ?? user.email ?? ''} permissions={permissions} availableModules={availableModules} onNavigate={navigate} />}
          {activeId === 'platform' && isPlatformAdmin && <PlatformConsole embedded onSignOut={onSignOut} />}
          {activeModule && school && permissions.includes(activeModule.permission) && <ModuleView module={activeModule} schoolId={school.schoolId} permissions={permissions} />}
          {!activeModule && activeId !== 'dashboard' && activeId !== 'platform' && <div className="permission-empty"><ShieldCheck aria-hidden="true" /><h2>Akses tidak tersedia</h2><p>Peran Anda belum memiliki izin untuk membuka bagian ini.</p></div>}
        </main>
      </div>
    </div>
  )
}
