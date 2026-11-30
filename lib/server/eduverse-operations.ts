import { FieldValue, Timestamp, type QueryDocumentSnapshot } from 'firebase-admin/firestore'
import { getFirebaseAdminFirestore } from '@/lib/firebase/admin'
import type { AuthenticatedUser } from '@/lib/server/eduverse-auth'
import { EduverseApiError } from '@/lib/server/eduverse-http'
import { isPlatformAdmin, requireSchoolPermission } from '@/lib/server/eduverse-auth'

export const ownerPermissions = [
  'dashboard.read',
  'academic_years.read', 'academic_years.create', 'academic_years.archive',
  'classes.read', 'classes.create', 'classes.archive',
  'students.read', 'students.create', 'students.archive',
  'teachers.read', 'teachers.create', 'teachers.archive',
  'subjects.read', 'subjects.create', 'subjects.archive',
  'schedules.read', 'schedules.create', 'schedules.archive',
  'attendance_records.read', 'attendance_records.create', 'attendance_records.archive',
  'achievements.read', 'achievements.create', 'achievements.archive',
  'extracurriculars.read', 'extracurriculars.create', 'extracurriculars.archive',
  'disciplinary_records.read', 'disciplinary_records.create', 'disciplinary_records.archive',
  'counseling_records.read', 'counseling_records.create', 'counseling_records.archive',
  'assignments.read', 'assignments.create', 'assignments.archive', 'assignments.upload',
  'submissions.read', 'submissions.create',
  'announcements.read', 'announcements.create', 'announcements.archive', 'announcements.upload',
  'conversations.read', 'conversations.create',
  'notifications.read',
  'guardians.read', 'guardians.create', 'guardians.archive',
  'guardian_relationships.read', 'guardian_relationships.create', 'guardian_relationships.archive',
  'staff.read', 'staff.create', 'staff.archive',
  'documents.read', 'documents.create', 'documents.archive', 'documents.upload',
  'members.read', 'school.settings.read', 'school.settings.update', 'audit_logs.read',
]

type RecordSchema = { required: string[]; fields: string[]; dates?: string[] }

const recordSchemas: Record<string, RecordSchema> = {
  academic_years: { required: ['name', 'startDate', 'endDate', 'status'], fields: ['name', 'startDate', 'endDate', 'status'], dates: ['startDate', 'endDate'] },
  classes: { required: ['name', 'grade', 'academicYear'], fields: ['name', 'grade', 'academicYear', 'homeroomTeacher'] },
  students: { required: ['studentId', 'fullName', 'className', 'status'], fields: ['studentId', 'fullName', 'className', 'status', 'admissionDate'], dates: ['admissionDate'] },
  teachers: { required: ['fullName', 'employeeId', 'employmentStatus'], fields: ['fullName', 'employeeId', 'subjects', 'employmentStatus'] },
  subjects: { required: ['name', 'code', 'status'], fields: ['name', 'code', 'grade', 'status'] },
  schedules: { required: ['className', 'subject', 'day', 'startTime', 'endTime'], fields: ['className', 'subject', 'teacherName', 'day', 'startTime', 'endTime'] },
  attendance_records: { required: ['studentId', 'studentName', 'className', 'date', 'status'], fields: ['studentId', 'studentName', 'className', 'date', 'status', 'note'], dates: ['date'] },
  achievements: { required: ['studentName', 'title', 'category', 'verificationStatus'], fields: ['studentName', 'title', 'category', 'achievementDate', 'level', 'verificationStatus'], dates: ['achievementDate'] },
  extracurriculars: { required: ['name', 'status'], fields: ['name', 'supervisor', 'schedule', 'status'] },
  disciplinary_records: { required: ['studentName', 'incidentDate', 'category', 'description'], fields: ['studentName', 'incidentDate', 'category', 'description', 'followUp'], dates: ['incidentDate'] },
  counseling_records: { required: ['studentId', 'studentName', 'appointmentDate', 'sessionStatus'], fields: ['studentId', 'studentName', 'appointmentDate', 'sessionStatus', 'restrictedNotes', 'followUpDate'], dates: ['appointmentDate', 'followUpDate'] },
  assignments: { required: ['title', 'className', 'subject', 'deadline', 'status'], fields: ['title', 'className', 'subject', 'deadline', 'instructions', 'status'], dates: ['deadline'] },
  announcements: { required: ['title', 'body', 'audience', 'status'], fields: ['title', 'body', 'audience', 'expiresAt', 'status'], dates: ['expiresAt'] },
  guardians: { required: ['fullName'], fields: ['fullName', 'email', 'phone', 'relationship'] },
  guardian_relationships: { required: ['studentId', 'guardianId', 'relationship', 'status'], fields: ['studentId', 'guardianId', 'relationship', 'status'] },
  staff: { required: ['fullName', 'employeeId', 'employmentStatus'], fields: ['fullName', 'employeeId', 'position', 'department', 'employmentStatus'] },
  documents: { required: ['title', 'category', 'accessLevel'], fields: ['title', 'category', 'documentDate', 'accessLevel', 'description'], dates: ['documentDate'] },
}

export type SchoolMembership = {
  schoolId: string
  schoolName: string
  roleId: string
  permissions: string[]
  primaryColor?: string
}

export type WorkspaceInvitation = {
  invitationId: string
  schoolId: string
  schoolName: string
  email: string
  roleId: string
}

function safeText(value: unknown, field: string, maxLength = 180) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maxLength) {
    throw new EduverseApiError('invalid-argument', `${field} tidak valid.`, 400)
  }
  return value.trim()
}

function objectData(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new EduverseApiError('invalid-argument', 'Data formulir tidak valid.', 400)
  }
  return value as Record<string, unknown>
}

function auditRef(schoolId: string) {
  return getFirebaseAdminFirestore().collection(`schools/${schoolId}/audit_logs`).doc()
}

export async function getMySchools(user: AuthenticatedUser) {
  const db = getFirebaseAdminFirestore()
  const email = String(user.email ?? '').toLowerCase()
  const [membershipQuery, invitationQuery, platformAdmin] = await Promise.all([
    db.collectionGroup('members').where('uid', '==', user.uid).where('status', '==', 'active').get(),
    email ? db.collectionGroup('invitations').where('email', '==', email).where('status', '==', 'pending').get() : Promise.resolve(null),
    isPlatformAdmin(user.uid),
  ])

  const schoolResults = await Promise.all(membershipQuery.docs.map(async (memberDoc) => {
    const schoolId = memberDoc.ref.parent.parent?.id
    if (!schoolId) return null
    const schoolSnapshot = await db.doc(`schools/${schoolId}`).get()
    const school = schoolSnapshot.data()
    if (!schoolSnapshot.exists || school?.status !== 'active') return null

    const member = memberDoc.data()
    const membership: SchoolMembership = {
      schoolId,
      schoolName: String(school.schoolName ?? 'Sekolah'),
      roleId: String(member.roleId ?? 'member'),
      permissions: Array.isArray(member.permissions) ? member.permissions.filter((item: unknown): item is string => typeof item === 'string') : [],
    }
    return typeof school.primaryColor === 'string' ? { ...membership, primaryColor: school.primaryColor } : membership
  }))

  const invitationResults = await Promise.all((invitationQuery?.docs ?? []).map(async (invitationDoc) => {
    const schoolId = invitationDoc.ref.parent.parent?.id
    if (!schoolId) return null
    const schoolSnapshot = await db.doc(`schools/${schoolId}`).get()
    const school = schoolSnapshot.data()
    const invitation = invitationDoc.data()
    if (!schoolSnapshot.exists || school?.status !== 'active' || !(invitation.expiresAt instanceof Timestamp) || invitation.expiresAt.toMillis() < Date.now()) return null
    return {
      invitationId: invitationDoc.id,
      schoolId,
      schoolName: String(school.schoolName ?? 'Sekolah'),
      email,
      roleId: String(invitation.roleId ?? 'member'),
    }
  }))

  return {
    schools: schoolResults.filter((school): school is SchoolMembership => school !== null),
    invitations: invitationResults.filter((invitation): invitation is WorkspaceInvitation => invitation !== null),
    isPlatformAdmin: platformAdmin,
  }
}

export async function getSchoolDashboard(user: AuthenticatedUser, schoolIdInput: unknown) {
  const schoolId = safeText(schoolIdInput, 'Workspace', 120)
  const member = await requireSchoolPermission(user.uid, schoolId, 'dashboard.read')
  const metricSpecs = [
    { key: 'students', label: 'Siswa terdaftar', collection: 'students', permission: 'students.read' },
    { key: 'classes', label: 'Kelas', collection: 'classes', permission: 'classes.read' },
    { key: 'teachers', label: 'Guru', collection: 'teachers', permission: 'teachers.read' },
    { key: 'attendance', label: 'Catatan presensi', collection: 'attendance_records', permission: 'attendance_records.read' },
  ]
  const memberPermissions = Array.isArray(member.permissions) ? member.permissions : []
  const metrics = await Promise.all(metricSpecs.filter((metric) => memberPermissions.includes(metric.permission)).map(async (metric) => {
    const snapshot = await getFirebaseAdminFirestore().collection(`schools/${schoolId}/${metric.collection}`).count().get()
    return { key: metric.key, label: metric.label, value: snapshot.data().count }
  }))

  let announcements: { id: string; title: string; body: string; publishedAt: string }[] = []
  if (memberPermissions.includes('announcements.read')) {
    const snapshot = await getFirebaseAdminFirestore().collection(`schools/${schoolId}/announcements`).where('status', '==', 'Terbit').orderBy('createdAt', 'desc').limit(4).get()
    announcements = snapshot.docs.map((item) => {
      const record = item.data()
      const timestamp = record.createdAt instanceof Timestamp ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(record.createdAt.toDate()) : ''
      return { id: item.id, title: String(record.title ?? ''), body: String(record.body ?? ''), publishedAt: timestamp }
    })
  }

  return { metrics, announcements }
}

export async function createSchoolApplication(user: AuthenticatedUser, inputValue: unknown) {
  const input = objectData(inputValue)
  const contactEmail = safeText(user.email, 'Email akun', 254).toLowerCase()
  const payload = {
    applicantUid: user.uid,
    contactName: safeText(input.contactName, 'Nama kontak', 160),
    contactEmail,
    institutionName: safeText(input.institutionName, 'Nama institusi', 160),
    institutionType: safeText(input.institutionType, 'Jenis institusi', 80),
    schoolIdentificationNumber: typeof input.schoolIdentificationNumber === 'string' ? input.schoolIdentificationNumber.trim().slice(0, 40) : '',
    contactPhone: safeText(input.contactPhone, 'Nomor kontak', 40),
    province: safeText(input.province, 'Provinsi', 100),
    city: safeText(input.city, 'Kota / kabupaten', 100),
    address: safeText(input.address, 'Alamat sekolah', 500),
    requestedPlan: safeText(input.requestedPlan, 'Paket', 60),
    status: 'pending',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  }

  const db = getFirebaseAdminFirestore()
  const existing = await db.collection('school_applications').where('applicantUid', '==', user.uid).where('status', '==', 'pending').limit(1).get()
  if (!existing.empty) throw new EduverseApiError('already-exists', 'Anda telah memiliki pengajuan yang sedang ditinjau.', 409)
  const application = await db.collection('school_applications').add(payload)
  return { applicationId: application.id, status: 'pending' }
}

export async function approveSchoolApplication(user: AuthenticatedUser, applicationIdInput: unknown, notesInput: unknown) {
  const applicationId = safeText(applicationIdInput, 'ID pengajuan', 120)
  const notes = typeof notesInput === 'string' ? notesInput.trim().slice(0, 1200) : ''
  const db = getFirebaseAdminFirestore()
  const applicationRef = db.doc(`school_applications/${applicationId}`)
  const schoolRef = db.collection('schools').doc()
  const invitationRef = schoolRef.collection('invitations').doc()
  const platformAudit = db.collection('platform_audit_logs').doc()

  await db.runTransaction(async (transaction) => {
    const applicationSnapshot = await transaction.get(applicationRef)
    if (!applicationSnapshot.exists || applicationSnapshot.data()?.status !== 'pending') {
      throw new EduverseApiError('failed-precondition', 'Pengajuan tidak ditemukan atau sudah diproses.', 412)
    }
    const application = applicationSnapshot.data()!
    transaction.create(schoolRef, {
      schoolName: application.institutionName,
      institutionType: application.institutionType,
      schoolIdentificationNumber: application.schoolIdentificationNumber ?? '',
      contactEmail: application.contactEmail,
      contactPhone: application.contactPhone,
      address: application.address,
      province: application.province,
      city: application.city,
      status: 'active',
      applicationId,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.create(invitationRef, {
      schoolId: schoolRef.id,
      email: String(application.contactEmail).toLowerCase(),
      roleId: 'school_owner',
      status: 'pending',
      permissions: ownerPermissions,
      createdAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })
    transaction.update(applicationRef, {
      status: 'approved',
      reviewedBy: user.uid,
      reviewedAt: FieldValue.serverTimestamp(),
      reviewNotes: notes,
      schoolId: schoolRef.id,
      invitationId: invitationRef.id,
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.create(platformAudit, {
      actorUid: user.uid,
      action: 'school_application_approved',
      applicationId,
      schoolId: schoolRef.id,
      createdAt: FieldValue.serverTimestamp(),
    })
  })

  return { schoolId: schoolRef.id, invitationId: invitationRef.id, status: 'approved' }
}

export async function rejectSchoolApplication(user: AuthenticatedUser, applicationIdInput: unknown, notesInput: unknown) {
  const applicationId = safeText(applicationIdInput, 'ID pengajuan', 120)
  const notes = typeof notesInput === 'string' ? notesInput.trim().slice(0, 1200) : ''
  const db = getFirebaseAdminFirestore()
  const applicationRef = db.doc(`school_applications/${applicationId}`)
  const platformAudit = db.collection('platform_audit_logs').doc()

  await db.runTransaction(async (transaction) => {
    const applicationSnapshot = await transaction.get(applicationRef)
    if (!applicationSnapshot.exists || applicationSnapshot.data()?.status !== 'pending') {
      throw new EduverseApiError('failed-precondition', 'Pengajuan tidak ditemukan atau sudah diproses.', 412)
    }
    transaction.update(applicationRef, {
      status: 'rejected',
      reviewedBy: user.uid,
      reviewedAt: FieldValue.serverTimestamp(),
      reviewNotes: notes,
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.create(platformAudit, {
      actorUid: user.uid,
      action: 'school_application_rejected',
      applicationId,
      createdAt: FieldValue.serverTimestamp(),
    })
  })

  return { status: 'rejected' }
}

export async function acceptOwnerInvitation(user: AuthenticatedUser, schoolIdInput: unknown, invitationIdInput: unknown) {
  const schoolId = safeText(schoolIdInput, 'Workspace', 120)
  const invitationId = safeText(invitationIdInput, 'Undangan', 120)
  const db = getFirebaseAdminFirestore()
  const invitationRef = db.doc(`schools/${schoolId}/invitations/${invitationId}`)
  const memberRef = db.doc(`schools/${schoolId}/members/${user.uid}`)
  const schoolRef = db.doc(`schools/${schoolId}`)

  await db.runTransaction(async (transaction) => {
    const [invitationSnapshot, schoolSnapshot, memberSnapshot] = await Promise.all([
      transaction.get(invitationRef),
      transaction.get(schoolRef),
      transaction.get(memberRef),
    ])
    if (!invitationSnapshot.exists || !schoolSnapshot.exists || schoolSnapshot.data()?.status !== 'active') {
      throw new EduverseApiError('not-found', 'Undangan atau workspace tidak tersedia.', 404)
    }
    const invitation = invitationSnapshot.data()!
    if (invitation.status !== 'pending' || !(invitation.expiresAt instanceof Timestamp) || Timestamp.now().toMillis() > invitation.expiresAt.toMillis()) {
      throw new EduverseApiError('failed-precondition', 'Undangan sudah digunakan atau kedaluwarsa.', 412)
    }
    if (String(invitation.email).toLowerCase() !== String(user.email).toLowerCase()) {
      throw new EduverseApiError('permission-denied', 'Undangan hanya dapat diterima oleh email yang dituju.', 403)
    }
    if (memberSnapshot.exists) {
      throw new EduverseApiError('already-exists', 'Akun sudah memiliki keanggotaan pada workspace ini.', 409)
    }

    const audit = auditRef(schoolId)
    transaction.create(memberRef, {
      uid: user.uid,
      email: String(user.email).toLowerCase(),
      roleId: 'school_owner',
      status: 'active',
      permissions: ownerPermissions,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.update(invitationRef, {
      status: 'accepted',
      acceptedBy: user.uid,
      acceptedAt: FieldValue.serverTimestamp(),
    })
    transaction.create(audit, {
      actorUid: user.uid,
      action: 'owner_invitation_accepted',
      invitationId,
      createdAt: FieldValue.serverTimestamp(),
    })
  })

  return { schoolId, status: 'active' }
}

export async function createSchoolRecord(user: AuthenticatedUser, inputValue: unknown) {
  const input = objectData(inputValue)
  const schoolId = safeText(input.schoolId, 'Workspace', 120)
  const collectionName = safeText(input.collection, 'Modul', 60)
  const schema = recordSchemas[collectionName]
  if (!schema) throw new EduverseApiError('invalid-argument', 'Modul ini tidak menerima pembuatan data langsung.', 400)
  await requireSchoolPermission(user.uid, schoolId, `${collectionName}.create`)

  const data = objectData(input.data)
  const keys = Object.keys(data)
  if (keys.some((key) => !schema.fields.includes(key))) {
    throw new EduverseApiError('invalid-argument', 'Data berisi kolom yang tidak diizinkan.', 400)
  }
  const cleaned: Record<string, string> = {}
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== 'string' || value.length > (key === 'restrictedNotes' || key === 'description' || key === 'instructions' || key === 'body' ? 4000 : 500)) {
      throw new EduverseApiError('invalid-argument', `Nilai ${key} tidak valid.`, 400)
    }
    cleaned[key] = value.trim()
  }
  for (const field of schema.required) {
    if (!cleaned[field]) throw new EduverseApiError('invalid-argument', `Kolom ${field} wajib diisi.`, 400)
  }
  for (const field of schema.dates ?? []) {
    if (cleaned[field] && !/^\d{4}-\d{2}-\d{2}$/.test(cleaned[field])) {
      throw new EduverseApiError('invalid-argument', `Format tanggal ${field} tidak valid.`, 400)
    }
  }
  if (collectionName === 'guardians' && cleaned.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned.email)) {
    throw new EduverseApiError('invalid-argument', 'Format email wali tidak valid.', 400)
  }
  if (collectionName === 'schedules' && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(cleaned.startTime ?? '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(cleaned.endTime ?? ''))) {
    throw new EduverseApiError('invalid-argument', 'Gunakan format waktu 24 jam HH:MM.', 400)
  }

  const db = getFirebaseAdminFirestore()
  const recordRef = db.collection(`schools/${schoolId}/${collectionName}`).doc()
  const audit = auditRef(schoolId)
  const now = FieldValue.serverTimestamp()
  await db.runTransaction(async (transaction) => {
    transaction.create(recordRef, { ...cleaned, createdAt: now, createdBy: user.uid, updatedAt: now, updatedBy: user.uid })
    transaction.create(audit, { actorUid: user.uid, action: 'record_created', collection: collectionName, recordId: recordRef.id, createdAt: now })
  })

  return { id: recordRef.id }
}

export async function archiveSchoolRecord(user: AuthenticatedUser, inputValue: unknown) {
  const input = objectData(inputValue)
  const schoolId = safeText(input.schoolId, 'Workspace', 120)
  const collectionName = safeText(input.collection, 'Modul', 60)
  const recordId = safeText(input.recordId, 'Data', 150)
  const reason = safeText(input.reason, 'Alasan arsip', 500)
  if (!recordSchemas[collectionName]) {
    throw new EduverseApiError('invalid-argument', 'Modul ini tidak dapat diarsipkan dari workspace.', 400)
  }
  await requireSchoolPermission(user.uid, schoolId, `${collectionName}.archive`)

  const db = getFirebaseAdminFirestore()
  const recordRef = db.doc(`schools/${schoolId}/${collectionName}/${recordId}`)
  const audit = auditRef(schoolId)
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(recordRef)
    if (!snapshot.exists) throw new EduverseApiError('not-found', 'Data tidak ditemukan.', 404)
    if (snapshot.data()?.archivedAt) throw new EduverseApiError('failed-precondition', 'Data sudah diarsipkan.', 412)
    transaction.update(recordRef, {
      archivedAt: FieldValue.serverTimestamp(),
      archivedBy: user.uid,
      archiveReason: reason,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: user.uid,
    })
    transaction.create(audit, {
      actorUid: user.uid,
      action: 'record_archived',
      collection: collectionName,
      recordId,
      reason,
      createdAt: FieldValue.serverTimestamp(),
    })
  })

  return { status: 'archived' }
}

export async function getPlatformOverview() {
  const db = getFirebaseAdminFirestore()
  const [schoolTotal, activeSchools, pendingApps, applications] = await Promise.all([
    db.collection('schools').count().get(),
    db.collection('schools').where('status', '==', 'active').count().get(),
    db.collection('school_applications').where('status', '==', 'pending').count().get(),
    db.collection('school_applications').where('status', '==', 'pending').orderBy('createdAt', 'desc').limit(20).get(),
  ])

  return {
    totals: { schools: schoolTotal.data().count, active: activeSchools.data().count, pending: pendingApps.data().count },
    applications: applications.docs.map((item: QueryDocumentSnapshot) => {
      const application = item.data()
      return {
        id: item.id,
        institutionName: String(application.institutionName ?? ''),
        institutionType: String(application.institutionType ?? ''),
        city: String(application.city ?? ''),
        province: String(application.province ?? ''),
        contactEmail: String(application.contactEmail ?? ''),
        contactPhone: String(application.contactPhone ?? ''),
        requestedPlan: String(application.requestedPlan ?? ''),
        status: String(application.status ?? 'pending'),
        createdAt: application.createdAt instanceof Timestamp ? application.createdAt.toDate().toISOString() : '',
      }
    }),
  }
}
