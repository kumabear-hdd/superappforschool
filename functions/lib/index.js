"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPlatformOverview = exports.archiveSchoolRecord = exports.createSchoolRecord = exports.acceptOwnerInvitation = exports.rejectSchoolApplication = exports.approveSchoolApplication = exports.createSchoolApplication = exports.getSchoolDashboard = exports.getMySchools = void 0;
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
(0, app_1.initializeApp)();
const db = (0, firestore_1.getFirestore)();
const ownerPermissions = [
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
];
const recordSchemas = {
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
};
function authenticated(request) {
    if (!request.auth)
        throw new https_1.HttpsError('unauthenticated', 'Masuk untuk melanjutkan.');
    return request.auth;
}
function verified(request) {
    const auth = authenticated(request);
    if (auth.token.email_verified !== true)
        throw new https_1.HttpsError('failed-precondition', 'Verifikasi email diperlukan sebelum melanjutkan.');
    return auth;
}
function safeText(value, field, maxLength = 180) {
    if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maxLength) {
        throw new https_1.HttpsError('invalid-argument', `${field} tidak valid.`);
    }
    return value.trim();
}
function objectData(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new https_1.HttpsError('invalid-argument', 'Data formulir tidak valid.');
    return value;
}
async function platformAdmin(uid) {
    const snapshot = await db.doc(`platform_users/${uid}`).get();
    return snapshot.exists && snapshot.data()?.status === 'active' && snapshot.data()?.role === 'super_admin';
}
async function requirePlatformAdmin(request) {
    const auth = authenticated(request);
    if (!(await platformAdmin(auth.uid)))
        throw new https_1.HttpsError('permission-denied', 'Akses konsol platform memerlukan peran super admin.');
    return auth;
}
async function requireSchoolPermission(uid, schoolId, permission) {
    if (!/^[A-Za-z0-9_-]{1,120}$/.test(schoolId))
        throw new https_1.HttpsError('invalid-argument', 'Workspace sekolah tidak valid.');
    const member = await db.doc(`schools/${schoolId}/members/${uid}`).get();
    if (!member.exists || member.data()?.uid !== uid || member.data()?.status !== 'active') {
        throw new https_1.HttpsError('permission-denied', 'Akun tidak memiliki keanggotaan aktif pada workspace ini.');
    }
    const permissions = member.data()?.permissions;
    if (!Array.isArray(permissions) || !permissions.includes(permission)) {
        throw new https_1.HttpsError('permission-denied', 'Peran Anda tidak memiliki izin untuk tindakan ini.');
    }
    return member.data();
}
function auditRef(schoolId) {
    return db.collection(`schools/${schoolId}/audit_logs`).doc();
}
exports.getMySchools = (0, https_1.onCall)(async (request) => {
    const auth = verified(request);
    const email = String(auth.token.email ?? '').toLowerCase();
    const [membershipQuery, invitationQuery, isPlatformAdmin] = await Promise.all([
        db.collectionGroup('members').where('uid', '==', auth.uid).where('status', '==', 'active').get(),
        email ? db.collectionGroup('invitations').where('email', '==', email).where('status', '==', 'pending').get() : Promise.resolve(null),
        platformAdmin(auth.uid),
    ]);
    const schools = await Promise.all(membershipQuery.docs.map(async (memberDoc) => {
        const schoolId = memberDoc.ref.parent.parent?.id;
        if (!schoolId)
            return null;
        const schoolSnapshot = await db.doc(`schools/${schoolId}`).get();
        if (!schoolSnapshot.exists || schoolSnapshot.data()?.status !== 'active')
            return null;
        const member = memberDoc.data();
        const membership = {
            schoolId,
            schoolName: String(schoolSnapshot.data()?.schoolName ?? 'Sekolah'),
            roleId: String(member.roleId ?? 'member'),
            permissions: Array.isArray(member.permissions) ? member.permissions.filter((item) => typeof item === 'string') : [],
        };
        return typeof schoolSnapshot.data()?.primaryColor === 'string' ? { ...membership, primaryColor: schoolSnapshot.data().primaryColor } : membership;
    }));
    const invitations = await Promise.all((invitationQuery?.docs ?? []).map(async (invitationDoc) => {
        const schoolId = invitationDoc.ref.parent.parent?.id;
        if (!schoolId)
            return null;
        const schoolSnapshot = await db.doc(`schools/${schoolId}`).get();
        const invitation = invitationDoc.data();
        if (!schoolSnapshot.exists || schoolSnapshot.data()?.status !== 'active' || !(invitation.expiresAt instanceof firestore_1.Timestamp) || invitation.expiresAt.toMillis() < Date.now())
            return null;
        return { invitationId: invitationDoc.id, schoolId, schoolName: String(schoolSnapshot.data()?.schoolName ?? 'Sekolah'), email, roleId: String(invitation.roleId ?? 'member') };
    }));
    return {
        schools: schools.filter((school) => Boolean(school)),
        invitations: invitations.filter((invitation) => Boolean(invitation)),
        isPlatformAdmin,
    };
});
exports.getSchoolDashboard = (0, https_1.onCall)(async (request) => {
    const auth = authenticated(request);
    const data = objectData(request.data);
    const schoolId = safeText(data.schoolId, 'Workspace', 120);
    const member = await requireSchoolPermission(auth.uid, schoolId, 'dashboard.read');
    const metricSpecs = [
        { key: 'students', label: 'Siswa terdaftar', collection: 'students', permission: 'students.read' },
        { key: 'classes', label: 'Kelas', collection: 'classes', permission: 'classes.read' },
        { key: 'teachers', label: 'Guru', collection: 'teachers', permission: 'teachers.read' },
        { key: 'attendance', label: 'Catatan presensi', collection: 'attendance_records', permission: 'attendance_records.read' },
    ];
    const metrics = await Promise.all(metricSpecs.filter((metric) => member.permissions.includes(metric.permission)).map(async (metric) => {
        const snapshot = await db.collection(`schools/${schoolId}/${metric.collection}`).count().get();
        return { key: metric.key, label: metric.label, value: snapshot.data().count };
    }));
    let announcements = [];
    if (member.permissions.includes('announcements.read')) {
        const snapshot = await db.collection(`schools/${schoolId}/announcements`).where('status', '==', 'Terbit').orderBy('createdAt', 'desc').limit(4).get();
        announcements = snapshot.docs.map((item) => {
            const record = item.data();
            const timestamp = record.createdAt instanceof firestore_1.Timestamp ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(record.createdAt.toDate()) : '';
            return { id: item.id, title: String(record.title ?? ''), body: String(record.body ?? ''), publishedAt: timestamp };
        });
    }
    return { metrics, announcements };
});
exports.createSchoolApplication = (0, https_1.onCall)(async (request) => {
    const auth = verified(request);
    const input = objectData(request.data);
    const contactEmail = safeText(auth.token.email, 'Email akun', 254).toLowerCase();
    const payload = {
        applicantUid: auth.uid,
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
        createdAt: firestore_1.FieldValue.serverTimestamp(),
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    };
    const existing = await db.collection('school_applications').where('applicantUid', '==', auth.uid).where('status', '==', 'pending').limit(1).get();
    if (!existing.empty)
        throw new https_1.HttpsError('already-exists', 'Anda telah memiliki pengajuan yang sedang ditinjau.');
    const application = await db.collection('school_applications').add(payload);
    return { applicationId: application.id, status: 'pending' };
});
exports.approveSchoolApplication = (0, https_1.onCall)(async (request) => {
    const auth = await requirePlatformAdmin(request);
    const input = objectData(request.data);
    const applicationId = safeText(input.applicationId, 'ID pengajuan', 120);
    const notes = typeof input.notes === 'string' ? input.notes.trim().slice(0, 1200) : '';
    const applicationRef = db.doc(`school_applications/${applicationId}`);
    const schoolRef = db.collection('schools').doc();
    const invitationRef = schoolRef.collection('invitations').doc();
    const platformAudit = db.collection('platform_audit_logs').doc();
    await db.runTransaction(async (transaction) => {
        const applicationSnapshot = await transaction.get(applicationRef);
        if (!applicationSnapshot.exists || applicationSnapshot.data()?.status !== 'pending')
            throw new https_1.HttpsError('failed-precondition', 'Pengajuan tidak ditemukan atau sudah diproses.');
        const application = applicationSnapshot.data();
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
            createdAt: firestore_1.FieldValue.serverTimestamp(),
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        transaction.create(invitationRef, {
            schoolId: schoolRef.id,
            email: String(application.contactEmail).toLowerCase(),
            roleId: 'school_owner',
            status: 'pending',
            permissions: ownerPermissions,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
            expiresAt: firestore_1.Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000),
        });
        transaction.update(applicationRef, {
            status: 'approved',
            reviewedBy: auth.uid,
            reviewedAt: firestore_1.FieldValue.serverTimestamp(),
            reviewNotes: notes,
            schoolId: schoolRef.id,
            invitationId: invitationRef.id,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        transaction.create(platformAudit, {
            actorUid: auth.uid,
            action: 'school_application_approved',
            applicationId,
            schoolId: schoolRef.id,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        });
    });
    return { schoolId: schoolRef.id, invitationId: invitationRef.id, status: 'approved' };
});
exports.rejectSchoolApplication = (0, https_1.onCall)(async (request) => {
    const auth = await requirePlatformAdmin(request);
    const input = objectData(request.data);
    const applicationId = safeText(input.applicationId, 'ID pengajuan', 120);
    const notes = typeof input.notes === 'string' ? input.notes.trim().slice(0, 1200) : '';
    const applicationRef = db.doc(`school_applications/${applicationId}`);
    const platformAudit = db.collection('platform_audit_logs').doc();
    await db.runTransaction(async (transaction) => {
        const applicationSnapshot = await transaction.get(applicationRef);
        if (!applicationSnapshot.exists || applicationSnapshot.data()?.status !== 'pending')
            throw new https_1.HttpsError('failed-precondition', 'Pengajuan tidak ditemukan atau sudah diproses.');
        transaction.update(applicationRef, { status: 'rejected', reviewedBy: auth.uid, reviewedAt: firestore_1.FieldValue.serverTimestamp(), reviewNotes: notes, updatedAt: firestore_1.FieldValue.serverTimestamp() });
        transaction.create(platformAudit, { actorUid: auth.uid, action: 'school_application_rejected', applicationId, createdAt: firestore_1.FieldValue.serverTimestamp() });
    });
    return { status: 'rejected' };
});
exports.acceptOwnerInvitation = (0, https_1.onCall)(async (request) => {
    const auth = verified(request);
    const input = objectData(request.data);
    const schoolId = safeText(input.schoolId, 'Workspace', 120);
    const invitationId = safeText(input.invitationId, 'Undangan', 120);
    const invitationRef = db.doc(`schools/${schoolId}/invitations/${invitationId}`);
    const memberRef = db.doc(`schools/${schoolId}/members/${auth.uid}`);
    const schoolRef = db.doc(`schools/${schoolId}`);
    await db.runTransaction(async (transaction) => {
        const [invitationSnapshot, schoolSnapshot, memberSnapshot] = await Promise.all([transaction.get(invitationRef), transaction.get(schoolRef), transaction.get(memberRef)]);
        if (!invitationSnapshot.exists || !schoolSnapshot.exists || schoolSnapshot.data()?.status !== 'active')
            throw new https_1.HttpsError('not-found', 'Undangan atau workspace tidak tersedia.');
        const invitation = invitationSnapshot.data();
        if (invitation.status !== 'pending' || !(invitation.expiresAt instanceof firestore_1.Timestamp) || firestore_1.Timestamp.now().toMillis() > invitation.expiresAt.toMillis())
            throw new https_1.HttpsError('failed-precondition', 'Undangan sudah digunakan atau kedaluwarsa.');
        if (String(invitation.email).toLowerCase() !== String(auth.token.email).toLowerCase())
            throw new https_1.HttpsError('permission-denied', 'Undangan hanya dapat diterima oleh email yang dituju.');
        if (memberSnapshot.exists)
            throw new https_1.HttpsError('already-exists', 'Akun sudah memiliki keanggotaan pada workspace ini.');
        transaction.create(memberRef, {
            uid: auth.uid,
            email: String(auth.token.email).toLowerCase(),
            roleId: 'school_owner',
            status: 'active',
            permissions: ownerPermissions,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        transaction.update(invitationRef, { status: 'accepted', acceptedBy: auth.uid, acceptedAt: firestore_1.FieldValue.serverTimestamp() });
    });
    return { schoolId, status: 'active' };
});
exports.createSchoolRecord = (0, https_1.onCall)(async (request) => {
    const auth = verified(request);
    const input = objectData(request.data);
    const schoolId = safeText(input.schoolId, 'Workspace', 120);
    const collectionName = safeText(input.collection, 'Modul', 60);
    const schema = recordSchemas[collectionName];
    if (!schema)
        throw new https_1.HttpsError('invalid-argument', 'Modul ini tidak menerima pembuatan data langsung.');
    await requireSchoolPermission(auth.uid, schoolId, `${collectionName}.create`);
    const data = objectData(input.data);
    const keys = Object.keys(data);
    if (keys.some((key) => !schema.fields.includes(key)))
        throw new https_1.HttpsError('invalid-argument', 'Data berisi kolom yang tidak diizinkan.');
    const cleaned = {};
    for (const [key, value] of Object.entries(data)) {
        if (typeof value !== 'string' || value.length > (key === 'restrictedNotes' || key === 'description' || key === 'instructions' || key === 'body' ? 4000 : 500)) {
            throw new https_1.HttpsError('invalid-argument', `Nilai ${key} tidak valid.`);
        }
        cleaned[key] = value.trim();
    }
    for (const field of schema.required) {
        if (!cleaned[field])
            throw new https_1.HttpsError('invalid-argument', `Kolom ${field} wajib diisi.`);
    }
    for (const field of schema.dates ?? []) {
        if (cleaned[field] && !/^\d{4}-\d{2}-\d{2}$/.test(cleaned[field]))
            throw new https_1.HttpsError('invalid-argument', `Format tanggal ${field} tidak valid.`);
    }
    if (collectionName === 'guardians' && cleaned.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned.email))
        throw new https_1.HttpsError('invalid-argument', 'Format email wali tidak valid.');
    if (collectionName === 'schedules' && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(cleaned.startTime ?? '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(cleaned.endTime ?? '')))
        throw new https_1.HttpsError('invalid-argument', 'Gunakan format waktu 24 jam HH:MM.');
    const recordRef = db.collection(`schools/${schoolId}/${collectionName}`).doc();
    const audit = auditRef(schoolId);
    const now = firestore_1.FieldValue.serverTimestamp();
    await db.runTransaction(async (transaction) => {
        transaction.create(recordRef, { ...cleaned, createdAt: now, createdBy: auth.uid, updatedAt: now, updatedBy: auth.uid });
        transaction.create(audit, { actorUid: auth.uid, action: 'record_created', collection: collectionName, recordId: recordRef.id, createdAt: now });
    });
    return { id: recordRef.id };
});
exports.archiveSchoolRecord = (0, https_1.onCall)(async (request) => {
    const auth = verified(request);
    const input = objectData(request.data);
    const schoolId = safeText(input.schoolId, 'Workspace', 120);
    const collectionName = safeText(input.collection, 'Modul', 60);
    const recordId = safeText(input.recordId, 'Data', 150);
    const reason = safeText(input.reason, 'Alasan arsip', 500);
    if (!recordSchemas[collectionName])
        throw new https_1.HttpsError('invalid-argument', 'Modul ini tidak dapat diarsipkan dari workspace.');
    await requireSchoolPermission(auth.uid, schoolId, `${collectionName}.archive`);
    const recordRef = db.doc(`schools/${schoolId}/${collectionName}/${recordId}`);
    const audit = auditRef(schoolId);
    await db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(recordRef);
        if (!snapshot.exists)
            throw new https_1.HttpsError('not-found', 'Data tidak ditemukan.');
        if (snapshot.data()?.archivedAt)
            throw new https_1.HttpsError('failed-precondition', 'Data sudah diarsipkan.');
        transaction.update(recordRef, { archivedAt: firestore_1.FieldValue.serverTimestamp(), archivedBy: auth.uid, archiveReason: reason, updatedAt: firestore_1.FieldValue.serverTimestamp(), updatedBy: auth.uid });
        transaction.create(audit, { actorUid: auth.uid, action: 'record_archived', collection: collectionName, recordId, reason, createdAt: firestore_1.FieldValue.serverTimestamp() });
    });
    return { status: 'archived' };
});
exports.getPlatformOverview = (0, https_1.onCall)(async (request) => {
    await requirePlatformAdmin(request);
    const [schoolTotal, activeSchools, pendingApps, applications] = await Promise.all([
        db.collection('schools').count().get(),
        db.collection('schools').where('status', '==', 'active').count().get(),
        db.collection('school_applications').where('status', '==', 'pending').count().get(),
        db.collection('school_applications').where('status', '==', 'pending').orderBy('createdAt', 'desc').limit(20).get(),
    ]);
    return {
        totals: { schools: schoolTotal.data().count, active: activeSchools.data().count, pending: pendingApps.data().count },
        applications: applications.docs.map((item) => {
            const application = item.data();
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
                createdAt: application.createdAt instanceof firestore_1.Timestamp ? application.createdAt.toDate().toISOString() : '',
            };
        }),
    };
});
//# sourceMappingURL=index.js.map