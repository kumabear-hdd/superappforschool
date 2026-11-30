import type { User } from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, type Firestore } from 'firebase/firestore'

const inflightProfileSyncs = new Map<string, Promise<void>>()

export async function syncUserProfile(
  db: Firestore,
  user: User,
  preferredName?: string,
  options: { updateExisting?: boolean } = {},
): Promise<void> {
  const existingTask = inflightProfileSyncs.get(user.uid)
  if (existingTask) return existingTask

  const task = (async () => {
    const normalizedEmail = (user.email ?? '').trim().toLowerCase()
    if (!normalizedEmail) {
      const error = new Error('Email akun autentikasi tidak tersedia untuk membuat profil.') as Error & { code?: string }
      error.code = 'failed-precondition'
      throw error
    }

    const displayName = (preferredName ?? user.displayName ?? '').trim() || normalizedEmail.split('@')[0] || 'Pengguna EDUVERSE'
    const userRef = doc(db, 'users', user.uid)
    const snapshot = await getDoc(userRef)

    if (!snapshot.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        fullName: displayName,
        email: normalizedEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      return
    }

    if (options.updateExisting) {
      const currentData = snapshot.data()
      await updateDoc(userRef, {
        fullName: displayName || String(currentData.fullName ?? ''),
        photoURL: user.photoURL ?? '',
        updatedAt: serverTimestamp(),
      })
    }
  })()

  inflightProfileSyncs.set(user.uid, task)
  try {
    await task
  } finally {
    inflightProfileSyncs.delete(user.uid)
  }
}
