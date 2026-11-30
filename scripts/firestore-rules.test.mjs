import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, test } from 'node:test'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { getBytes, ref, uploadString } from 'firebase/storage'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'

let environment

before(async () => {
  const [firestoreRules, storageRules] = await Promise.all([
    readFile(new URL('../firestore.rules', import.meta.url), 'utf8'),
    readFile(new URL('../storage.rules', import.meta.url), 'utf8'),
  ])
  environment = await initializeTestEnvironment({
    projectId: 'demo-eduverse',
    firestore: { rules: firestoreRules },
    storage: { rules: storageRules },
  })

  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'schools/school-a'), { schoolName: 'Sekolah A', status: 'active' })
    await setDoc(doc(db, 'schools/school-b'), { schoolName: 'Sekolah B', status: 'active' })
    await setDoc(doc(db, 'schools/school-a/members/teacher-a'), {
      uid: 'teacher-a', status: 'active', permissions: ['students.read', 'documents.read', 'documents.upload'],
    })
    await setDoc(doc(db, 'schools/school-a/members/disabled-user'), {
      uid: 'disabled-user', status: 'disabled', permissions: ['students.read'],
    })
    await setDoc(doc(db, 'schools/school-a/students/student-a'), { fullName: 'Siswa A' })
    await setDoc(doc(db, 'schools/school-b/students/student-b'), { fullName: 'Siswa B' })
    await setDoc(doc(db, 'schools/school-a/counseling_records/case-a'), { studentId: 'student-a', restrictedNotes: 'private' })
  })
})

after(async () => {
  await environment?.cleanup()
})

test('active member can read an authorized record in its own tenant', async () => {
  const db = environment.authenticatedContext('teacher-a', { email_verified: true }).firestore()
  await assertSucceeds(getDoc(doc(db, 'schools/school-a/students/student-a')))
})

test('tenant membership does not grant access to another school', async () => {
  const db = environment.authenticatedContext('teacher-a', { email_verified: true }).firestore()
  await assertFails(getDoc(doc(db, 'schools/school-b/students/student-b')))
})

test('missing and disabled memberships cannot read tenant records', async () => {
  const missing = environment.authenticatedContext('outsider', { email_verified: true }).firestore()
  const disabled = environment.authenticatedContext('disabled-user', { email_verified: true }).firestore()
  await assertFails(getDoc(doc(missing, 'schools/school-a/students/student-a')))
  await assertFails(getDoc(doc(disabled, 'schools/school-a/students/student-a')))
})

test('ordinary student permission does not grant counseling access', async () => {
  const db = environment.authenticatedContext('teacher-a', { email_verified: true }).firestore()
  await assertFails(getDoc(doc(db, 'schools/school-a/counseling_records/case-a')))
})

test('tenant collection writes from the browser are denied', async () => {
  const db = environment.authenticatedContext('teacher-a', { email_verified: true }).firestore()
  await assertFails(setDoc(doc(db, 'schools/school-a/students/forged'), { fullName: 'Forged' }))
})

test('authorized private Storage upload works only in the matching tenant', async () => {
  const storage = environment.authenticatedContext('teacher-a', { email_verified: true }).storage()
  const ownFile = ref(storage, 'schools/school-a/documents/teacher-a/notice.pdf')
  await assertSucceeds(uploadString(ownFile, 'private document', 'raw', { contentType: 'application/pdf' }))
  await assertSucceeds(getBytes(ownFile))
  const otherTenant = ref(storage, 'schools/school-b/documents/teacher-a/notice.pdf')
  await assertFails(uploadString(otherTenant, 'private document', 'raw', { contentType: 'application/pdf' }))
})

test('Storage rejects content types outside the explicit allowlist', async () => {
  const storage = environment.authenticatedContext('teacher-a', { email_verified: true }).storage()
  const file = ref(storage, 'schools/school-a/documents/teacher-a/page.html')
  await assertFails(uploadString(file, '<script></script>', 'raw', { contentType: 'text/html' }))
})
