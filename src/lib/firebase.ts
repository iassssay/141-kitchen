import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  initializeAuth,
  inMemoryPersistence,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth'
import {
  collection,
  doc,
  getDocs,
  getFirestore,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore'
import type { MemberRecord, MemberRole, MemberStatus } from '../types'

// User-provided Firebase configuration for project: kitchen-14507
export const firebaseConfig = {
  apiKey: 'AIzaSyB9MZkfVfBoSehA49hFzplissAcfrOLxKg',
  authDomain: 'kitchen-14507.firebaseapp.com',
  projectId: 'kitchen-14507',
  storageBucket: 'kitchen-14507.firebasestorage.app',
  messagingSenderId: '765650371481',
  appId: '1:765650371481:web:6540f55e2c6180f9110908',
}

// Safely initialize Firebase so restricted sandboxed Preview iframes (where indexedDB / localStorage may throw)
// never crash top-level module evaluation into a blank white screen.
let appInstance: FirebaseApp | null = null
let authInstance: Auth | null = null
let dbInstance: Firestore | null = null

try {
  appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig)
} catch {
  appInstance = null
}

if (appInstance) {
  try {
    // Prefer localStorage persistence with automatic inMemory fallback for strict sandboxed iframes
    authInstance = initializeAuth(appInstance, {
      persistence: [browserLocalPersistence, inMemoryPersistence],
    })
  } catch {
    try {
      authInstance = getAuth(appInstance)
    } catch {
      authInstance = null
    }
  }

  try {
    dbInstance = getFirestore(appInstance)
  } catch {
    dbInstance = null
  }
}

export const app = appInstance
export const auth = authInstance
export const db = dbInstance

const LOCAL_MEMBERS_KEY = '141_kitchen_members_mirror_v1'

const SEED_TEAM_MEMBERS: MemberRecord[] = [
  {
    uid: 'seed-mgr-141',
    displayName: '陳志豪',
    email: 'manager@141kitchen.tw',
    role: 'admin',
    status: 'active',
    storeBranch: '中壢廣州創始店',
    createdAt: '2026-10-12 09:15',
    lastLoginAt: '2026-12-07 21:30',
    source: 'local',
  },
  {
    uid: 'seed-ops-204',
    displayName: '林冠宇',
    email: 'guanyu.lin@141kitchen.tw',
    role: 'manager',
    status: 'active',
    storeBranch: '中壢廣州創始店',
    createdAt: '2026-10-28 11:02',
    lastLoginAt: '2026-12-07 19:45',
    source: 'local',
  },
  {
    uid: 'seed-stf-308',
    displayName: '許雅婷',
    email: 'yating.hsu@141kitchen.tw',
    role: 'staff',
    status: 'active',
    storeBranch: '中壢廣州創始店',
    createdAt: '2026-11-05 14:20',
    lastLoginAt: '2026-12-07 18:10',
    source: 'local',
  },
  {
    uid: 'seed-stf-412',
    displayName: '吳承翰',
    email: 'chenghan.wu@141kitchen.tw',
    role: 'staff',
    status: 'disabled',
    storeBranch: '中壢廣州創始店',
    createdAt: '2026-11-18 10:05',
    lastLoginAt: '2026-12-01 13:22',
    source: 'local',
  },
]

let memoryMembersFallback: MemberRecord[] = [...SEED_TEAM_MEMBERS]

function formatNow(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function readLocalMembers(): MemberRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_MEMBERS_KEY)
    if (!raw) {
      window.localStorage.setItem(LOCAL_MEMBERS_KEY, JSON.stringify(SEED_TEAM_MEMBERS))
      return [...SEED_TEAM_MEMBERS]
    }
    const parsed = JSON.parse(raw) as MemberRecord[]
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...SEED_TEAM_MEMBERS]
  } catch {
    return [...memoryMembersFallback]
  }
}

function writeLocalMembers(members: MemberRecord[]) {
  memoryMembersFallback = [...members]
  try {
    window.localStorage.setItem(LOCAL_MEMBERS_KEY, JSON.stringify(members))
  } catch {
    // Sandboxed iframe without storage access; keep in-memory copy
  }
}

function upsertLocalMember(record: MemberRecord) {
  const existing = readLocalMembers()
  const idx = existing.findIndex((m) => m.uid === record.uid || m.email === record.email)
  if (idx >= 0) {
    existing[idx] = { ...existing[idx], ...record }
  } else {
    existing.unshift(record)
  }
  writeLocalMembers(existing)
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: string }).code)
      : ''
  switch (code) {
    case 'auth/email-already-in-use':
      return '此電子信箱已被註冊，請直接登入或使用「忘記密碼」。'
    case 'auth/invalid-email':
      return '電子信箱格式不正確，請重新確認。'
    case 'auth/weak-password':
      return '密碼強度不足，請至少設定 6 個字元以上。'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return '電子信箱或密碼錯誤，請再試一次。'
    case 'auth/user-not-found':
      return '查無此電子信箱帳號，請先註冊或確認輸入無誤。'
    case 'auth/user-disabled':
      return '此帳號已被系統管理員停用，請聯繫店長協助。'
    case 'auth/too-many-requests':
      return '嘗試次數過多，請稍後再試或透過忘記密碼重設。'
    case 'auth/operation-not-allowed':
      return 'Firebase 主控台尚未啟用「電子郵件／密碼」登入方式，請於 Firebase Console → Authentication 啟用。'
    case 'auth/network-request-failed':
      return '網路連線異常，無法連接 Firebase 驗證伺服器。'
    default:
      return code ? `驗證發生錯誤（${code}），請稍後再試。` : '無法完成驗證操作，請檢查輸入資料。'
  }
}

export async function registerWithEmail(name: string, email: string, password: string): Promise<User> {
  if (!auth) {
    throw { code: 'auth/network-request-failed' }
  }
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
  await updateProfile(cred.user, { displayName: name.trim() })

  const now = formatNow()
  const profile: MemberRecord = {
    uid: cred.user.uid,
    displayName: name.trim(),
    email: email.trim().toLowerCase(),
    role: 'manager',
    status: 'active',
    storeBranch: '中壢廣州創始店',
    createdAt: now,
    lastLoginAt: now,
    source: 'firebase',
  }

  upsertLocalMember(profile)

  if (db) {
    try {
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: profile.uid,
        displayName: profile.displayName,
        email: profile.email,
        role: profile.role,
        status: profile.status,
        storeBranch: profile.storeBranch,
        createdAt: profile.createdAt,
        lastLoginAt: profile.lastLoginAt,
      })
    } catch {
      // Firestore rules may still be locked; local mirror preserves immediate visibility
    }
  }

  return cred.user
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  if (!auth) {
    throw { code: 'auth/network-request-failed' }
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
  const now = formatNow()

  const profile: MemberRecord = {
    uid: cred.user.uid,
    displayName: cred.user.displayName || email.split('@')[0],
    email: cred.user.email || email.trim().toLowerCase(),
    role: 'manager',
    status: 'active',
    storeBranch: '中壢廣州創始店',
    createdAt: now,
    lastLoginAt: now,
    source: 'firebase',
  }
  upsertLocalMember(profile)

  if (db) {
    try {
      await setDoc(
        doc(db, 'users', cred.user.uid),
        {
          uid: cred.user.uid,
          displayName: profile.displayName,
          email: profile.email,
          lastLoginAt: now,
        },
        { merge: true },
      )
    } catch {
      // Graceful fallback when Firestore isn't open
    }
  }

  return cred.user
}

export async function resetPasswordByEmail(email: string): Promise<void> {
  if (!auth) {
    throw { code: 'auth/network-request-failed' }
  }
  await sendPasswordResetEmail(auth, email.trim())
}

export async function logoutFirebase(): Promise<void> {
  if (!auth) return
  await signOut(auth)
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  if (!auth) {
    callback(null)
    return () => {}
  }
  try {
    return onAuthStateChanged(auth, callback)
  } catch {
    callback(null)
    return () => {}
  }
}

export interface MemberFetchResult {
  members: MemberRecord[]
  firestoreStatus: 'connected' | 'permission-needed' | 'offline'
  cloudCount: number
  errorDetail?: string
}

export async function fetchAllMembers(currentUser: User | null): Promise<MemberFetchResult> {
  const localMembers = readLocalMembers()
  const mergedMap = new Map<string, MemberRecord>()

  localMembers.forEach((m) => mergedMap.set(m.uid, m))

  if (currentUser) {
    const existing = mergedMap.get(currentUser.uid)
    const now = formatNow()
    mergedMap.set(currentUser.uid, {
      uid: currentUser.uid,
      displayName:
        currentUser.displayName || existing?.displayName || currentUser.email?.split('@')[0] || '門市使用者',
      email: currentUser.email || existing?.email || '',
      role: existing?.role || 'admin',
      status: existing?.status || 'active',
      storeBranch: existing?.storeBranch || '中壢廣州創始店',
      createdAt: existing?.createdAt || now,
      lastLoginAt: now,
      source: 'firebase',
    })
  }

  if (!db) {
    const sorted = Array.from(mergedMap.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    )
    return { members: sorted, firestoreStatus: 'offline', cloudCount: currentUser ? 1 : 0 }
  }

  try {
    const snap = await getDocs(collection(db, 'users'))
    let cloudCount = 0
    snap.forEach((docSnap) => {
      const data = docSnap.data()
      cloudCount += 1
      mergedMap.set(docSnap.id, {
        uid: docSnap.id,
        displayName: String(data.displayName || '未命名會員'),
        email: String(data.email || ''),
        role: (data.role as MemberRole) || 'staff',
        status: (data.status as MemberStatus) || 'active',
        storeBranch: String(data.storeBranch || '中壢廣州創始店'),
        createdAt: String(data.createdAt || formatNow()),
        lastLoginAt: String(data.lastLoginAt || formatNow()),
        source: 'firebase',
      })
    })

    const sorted = Array.from(mergedMap.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    )
    writeLocalMembers(sorted)
    return { members: sorted, firestoreStatus: 'connected', cloudCount }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const isPerm =
      msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('missing or insufficient')
    const sorted = Array.from(mergedMap.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    )
    return {
      members: sorted,
      firestoreStatus: isPerm ? 'permission-needed' : 'offline',
      cloudCount: currentUser ? 1 : 0,
      errorDetail: msg,
    }
  }
}

export async function updateMemberRole(uid: string, role: MemberRole): Promise<boolean> {
  const local = readLocalMembers().map((m) => (m.uid === uid ? { ...m, role } : m))
  writeLocalMembers(local)
  if (!db) return false
  try {
    await updateDoc(doc(db, 'users', uid), { role })
    return true
  } catch {
    return false
  }
}

export async function updateMemberStatus(uid: string, status: MemberStatus): Promise<boolean> {
  const local = readLocalMembers().map((m) => (m.uid === uid ? { ...m, status } : m))
  writeLocalMembers(local)
  if (!db) return false
  try {
    await updateDoc(doc(db, 'users', uid), { status })
    return true
  } catch {
    return false
  }
}

export async function createManualMember(input: {
  displayName: string
  email: string
  role: MemberRole
  storeBranch: string
}): Promise<{ member: MemberRecord; syncedToCloud: boolean }> {
  const now = formatNow()
  const uid = `usr-${Date.now().toString(36)}`
  const member: MemberRecord = {
    uid,
    displayName: input.displayName.trim(),
    email: input.email.trim().toLowerCase(),
    role: input.role,
    status: 'active',
    storeBranch: input.storeBranch.trim() || '中壢廣州創始店',
    createdAt: now,
    lastLoginAt: '尚未登入',
    source: 'local',
  }

  let syncedToCloud = false
  if (db) {
    try {
      await setDoc(doc(db, 'users', uid), {
        uid: member.uid,
        displayName: member.displayName,
        email: member.email,
        role: member.role,
        status: member.status,
        storeBranch: member.storeBranch,
        createdAt: member.createdAt,
        lastLoginAt: member.lastLoginAt,
      })
      member.source = 'firebase'
      syncedToCloud = true
    } catch {
      // Saved in local mirror
    }
  }

  upsertLocalMember(member)
  return { member, syncedToCloud }
}
