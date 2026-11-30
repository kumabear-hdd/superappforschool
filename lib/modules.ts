export type FieldDefinition = {
  name: string
  label: string
  type?: 'text' | 'date' | 'email' | 'number' | 'select' | 'textarea'
  required?: boolean
  options?: string[]
  placeholder?: string
}

export type ModuleDefinition = {
  id: string
  label: string
  singular: string
  description: string
  collection: string
  permission: string
  group: string
  fields: FieldDefinition[]
  columns: string[]
  readOnly?: boolean
}

export const modules: ModuleDefinition[] = [
  {
    id: 'academic-years', label: 'Tahun ajaran', singular: 'Tahun ajaran', description: 'Atur periode akademik dan semester sekolah.', collection: 'academic_years', permission: 'academic_years.read', group: 'Akademik',
    fields: [{ name: 'name', label: 'Nama tahun ajaran', required: true }, { name: 'startDate', label: 'Tanggal mulai', type: 'date', required: true }, { name: 'endDate', label: 'Tanggal selesai', type: 'date', required: true }, { name: 'status', label: 'Status', type: 'select', options: ['Aktif', 'Akan datang', 'Selesai'], required: true }], columns: ['name', 'startDate', 'endDate', 'status'],
  },
  {
    id: 'classes', label: 'Kelas', singular: 'Kelas', description: 'Kelola rombongan belajar dan wali kelas.', collection: 'classes', permission: 'classes.read', group: 'Akademik',
    fields: [{ name: 'name', label: 'Nama kelas', required: true }, { name: 'grade', label: 'Tingkat', required: true }, { name: 'academicYear', label: 'Tahun ajaran', required: true }, { name: 'homeroomTeacher', label: 'Wali kelas' }], columns: ['name', 'grade', 'academicYear', 'homeroomTeacher'],
  },
  {
    id: 'students', label: 'Data siswa', singular: 'Siswa', description: 'Simpan dan cari data siswa sesuai kewenangan.', collection: 'students', permission: 'students.read', group: 'Akademik',
    fields: [{ name: 'studentId', label: 'NIS / ID siswa', required: true }, { name: 'fullName', label: 'Nama lengkap', required: true }, { name: 'className', label: 'Kelas', required: true }, { name: 'status', label: 'Status', type: 'select', options: ['Aktif', 'Pindah', 'Lulus', 'Arsip'], required: true }, { name: 'admissionDate', label: 'Tanggal masuk', type: 'date' }], columns: ['studentId', 'fullName', 'className', 'status'],
  },
  {
    id: 'teachers', label: 'Data guru', singular: 'Guru', description: 'Kelola profil dan penugasan guru.', collection: 'teachers', permission: 'teachers.read', group: 'Akademik',
    fields: [{ name: 'fullName', label: 'Nama lengkap', required: true }, { name: 'employeeId', label: 'NIP / ID pegawai', required: true }, { name: 'subjects', label: 'Mata pelajaran' }, { name: 'employmentStatus', label: 'Status kepegawaian', type: 'select', options: ['Aktif', 'Cuti', 'Nonaktif'], required: true }], columns: ['fullName', 'employeeId', 'subjects', 'employmentStatus'],
  },
  {
    id: 'subjects', label: 'Mata pelajaran', singular: 'Mata pelajaran', description: 'Atur mata pelajaran dan kode akademik.', collection: 'subjects', permission: 'subjects.read', group: 'Akademik',
    fields: [{ name: 'name', label: 'Nama mata pelajaran', required: true }, { name: 'code', label: 'Kode', required: true }, { name: 'grade', label: 'Tingkat' }, { name: 'status', label: 'Status', type: 'select', options: ['Aktif', 'Nonaktif'], required: true }], columns: ['name', 'code', 'grade', 'status'],
  },
  {
    id: 'schedules', label: 'Jadwal', singular: 'Jadwal', description: 'Atur jadwal kelas dan pengajar.', collection: 'schedules', permission: 'schedules.read', group: 'Akademik',
    fields: [{ name: 'className', label: 'Kelas', required: true }, { name: 'subject', label: 'Mata pelajaran', required: true }, { name: 'teacherName', label: 'Guru' }, { name: 'day', label: 'Hari', type: 'select', options: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], required: true }, { name: 'startTime', label: 'Mulai', placeholder: '07:30', required: true }, { name: 'endTime', label: 'Selesai', placeholder: '09:00', required: true }], columns: ['day', 'startTime', 'endTime', 'className', 'subject'],
  },
  {
    id: 'attendance', label: 'Presensi siswa', singular: 'Catatan presensi', description: 'Catat kehadiran harian dan tindak lanjuti ketidakhadiran.', collection: 'attendance_records', permission: 'attendance_records.read', group: 'Presensi',
    fields: [{ name: 'studentId', label: 'ID siswa', required: true }, { name: 'studentName', label: 'Nama siswa', required: true }, { name: 'className', label: 'Kelas', required: true }, { name: 'date', label: 'Tanggal', type: 'date', required: true }, { name: 'status', label: 'Status kehadiran', type: 'select', options: ['Hadir', 'Izin', 'Sakit', 'Alpa', 'Terlambat'], required: true }, { name: 'note', label: 'Catatan', type: 'textarea' }], columns: ['date', 'studentName', 'className', 'status'],
  },
  {
    id: 'achievements', label: 'Prestasi', singular: 'Prestasi', description: 'Dokumentasikan prestasi dan proses verifikasinya.', collection: 'achievements', permission: 'achievements.read', group: 'Kesiswaan',
    fields: [{ name: 'studentName', label: 'Nama siswa', required: true }, { name: 'title', label: 'Nama prestasi', required: true }, { name: 'category', label: 'Kategori', required: true }, { name: 'achievementDate', label: 'Tanggal', type: 'date' }, { name: 'level', label: 'Tingkat' }, { name: 'verificationStatus', label: 'Verifikasi', type: 'select', options: ['Menunggu', 'Terverifikasi', 'Ditolak'], required: true }], columns: ['title', 'studentName', 'category', 'level', 'verificationStatus'],
  },
  {
    id: 'extracurriculars', label: 'Ekstrakurikuler', singular: 'Ekstrakurikuler', description: 'Kelola kegiatan, pembina, dan jadwal ekstrakurikuler.', collection: 'extracurriculars', permission: 'extracurriculars.read', group: 'Kesiswaan',
    fields: [{ name: 'name', label: 'Nama kegiatan', required: true }, { name: 'supervisor', label: 'Pembina' }, { name: 'schedule', label: 'Jadwal' }, { name: 'status', label: 'Status', type: 'select', options: ['Aktif', 'Nonaktif'], required: true }], columns: ['name', 'supervisor', 'schedule', 'status'],
  },
  {
    id: 'discipline', label: 'Kedisiplinan', singular: 'Catatan kedisiplinan', description: 'Akses terbatas untuk petugas yang berwenang.', collection: 'disciplinary_records', permission: 'disciplinary_records.read', group: 'Kesiswaan',
    fields: [{ name: 'studentName', label: 'Nama siswa', required: true }, { name: 'incidentDate', label: 'Tanggal kejadian', type: 'date', required: true }, { name: 'category', label: 'Kategori', required: true }, { name: 'description', label: 'Deskripsi', type: 'textarea', required: true }, { name: 'followUp', label: 'Tindak lanjut', type: 'textarea' }], columns: ['studentName', 'incidentDate', 'category'],
  },
  {
    id: 'counseling', label: 'Konseling', singular: 'Catatan konseling', description: 'Catatan konseling rahasia dengan izin khusus.', collection: 'counseling_records', permission: 'counseling_records.read', group: 'Kesiswaan',
    fields: [{ name: 'studentId', label: 'ID siswa', required: true }, { name: 'studentName', label: 'Nama siswa', required: true }, { name: 'appointmentDate', label: 'Tanggal sesi', type: 'date', required: true }, { name: 'sessionStatus', label: 'Status sesi', type: 'select', options: ['Terjadwal', 'Selesai', 'Dijadwalkan ulang'], required: true }, { name: 'restrictedNotes', label: 'Catatan terbatas', type: 'textarea' }, { name: 'followUpDate', label: 'Tindak lanjut', type: 'date' }], columns: ['studentName', 'appointmentDate', 'sessionStatus'],
  },
  {
    id: 'assignments', label: 'Tugas', singular: 'Tugas', description: 'Terbitkan tugas, tenggat, dan petunjuk untuk kelas.', collection: 'assignments', permission: 'assignments.read', group: 'Pembelajaran',
    fields: [{ name: 'title', label: 'Judul tugas', required: true }, { name: 'className', label: 'Kelas', required: true }, { name: 'subject', label: 'Mata pelajaran', required: true }, { name: 'deadline', label: 'Tenggat', type: 'date', required: true }, { name: 'instructions', label: 'Petunjuk', type: 'textarea' }, { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Terbit', 'Ditutup'], required: true }], columns: ['title', 'className', 'subject', 'deadline', 'status'],
  },
  {
    id: 'submissions', label: 'Pengumpulan tugas', singular: 'Pengumpulan tugas', description: 'Pantau status pengumpulan dan umpan balik guru.', collection: 'submissions', permission: 'submissions.read', group: 'Pembelajaran', readOnly: true,
    fields: [], columns: ['assignmentTitle', 'studentName', 'submittedAt', 'status'],
  },
  {
    id: 'announcements', label: 'Pengumuman', singular: 'Pengumuman', description: 'Bagikan informasi kepada warga sekolah yang dituju.', collection: 'announcements', permission: 'announcements.read', group: 'Komunikasi',
    fields: [{ name: 'title', label: 'Judul', required: true }, { name: 'body', label: 'Isi pengumuman', type: 'textarea', required: true }, { name: 'audience', label: 'Audiens', type: 'select', options: ['Seluruh sekolah', 'Guru', 'Siswa', 'Orang tua', 'Kelas tertentu'], required: true }, { name: 'expiresAt', label: 'Berakhir pada', type: 'date' }, { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Terbit', 'Diarsipkan'], required: true }], columns: ['title', 'audience', 'status', 'expiresAt'],
  },
  {
    id: 'messages', label: 'Pesan', singular: 'Pesan', description: 'Komunikasi internal sesuai keanggotaan percakapan.', collection: 'conversations', permission: 'conversations.read', group: 'Komunikasi', readOnly: true,
    fields: [], columns: ['title', 'lastMessageAt', 'participantCount'],
  },
  {
    id: 'notifications', label: 'Notifikasi', singular: 'Notifikasi', description: 'Notifikasi akun dan aktivitas sekolah.', collection: 'notifications', permission: 'notifications.read', group: 'Komunikasi', readOnly: true,
    fields: [], columns: ['title', 'category', 'createdAt', 'readStatus'],
  },
  {
    id: 'guardians', label: 'Data wali', singular: 'Wali', description: 'Kelola informasi wali siswa sesuai izin.', collection: 'guardians', permission: 'guardians.read', group: 'Orang tua',
    fields: [{ name: 'fullName', label: 'Nama lengkap', required: true }, { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Nomor telepon' }, { name: 'relationship', label: 'Hubungan dengan siswa' }], columns: ['fullName', 'relationship', 'email', 'phone'],
  },
  {
    id: 'guardian-relationships', label: 'Relasi siswa dan wali', singular: 'Relasi wali', description: 'Verifikasi relasi sebelum data siswa dapat diakses wali.', collection: 'guardian_relationships', permission: 'guardian_relationships.read', group: 'Orang tua',
    fields: [{ name: 'studentId', label: 'ID siswa', required: true }, { name: 'guardianId', label: 'ID wali', required: true }, { name: 'relationship', label: 'Hubungan', required: true }, { name: 'status', label: 'Status verifikasi', type: 'select', options: ['Menunggu', 'Terverifikasi', 'Ditolak'], required: true }], columns: ['studentId', 'guardianId', 'relationship', 'status'],
  },
  {
    id: 'staff', label: 'Data staf', singular: 'Staf', description: 'Kelola profil dan status kepegawaian staf.', collection: 'staff', permission: 'staff.read', group: 'Kepegawaian',
    fields: [{ name: 'fullName', label: 'Nama lengkap', required: true }, { name: 'employeeId', label: 'ID pegawai', required: true }, { name: 'position', label: 'Jabatan' }, { name: 'department', label: 'Departemen' }, { name: 'employmentStatus', label: 'Status', type: 'select', options: ['Aktif', 'Cuti', 'Nonaktif'], required: true }], columns: ['fullName', 'employeeId', 'position', 'department', 'employmentStatus'],
  },
  {
    id: 'documents', label: 'Pusat dokumen', singular: 'Dokumen', description: 'Indeks dokumen sekolah dengan tingkat akses yang jelas.', collection: 'documents', permission: 'documents.read', group: 'Administrasi',
    fields: [{ name: 'title', label: 'Nama dokumen', required: true }, { name: 'category', label: 'Kategori', required: true }, { name: 'documentDate', label: 'Tanggal dokumen', type: 'date' }, { name: 'accessLevel', label: 'Tingkat akses', type: 'select', options: ['Warga sekolah', 'Peran tertentu', 'Departemen'], required: true }, { name: 'description', label: 'Deskripsi', type: 'textarea' }], columns: ['title', 'category', 'documentDate', 'accessLevel'],
  },
]

export const moduleGroups = ['Akademik', 'Presensi', 'Kesiswaan', 'Pembelajaran', 'Komunikasi', 'Orang tua', 'Kepegawaian', 'Administrasi']
