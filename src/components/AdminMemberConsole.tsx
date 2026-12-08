import type { User } from 'firebase/auth'
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudOff,
  Flame,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  createManualMember,
  fetchAllMembers,
  firebaseConfig,
  mapFirebaseAuthError,
  resetPasswordByEmail,
  updateMemberRole,
  updateMemberStatus,
} from '../lib/firebase'
import type { MemberRecord, MemberRole, MemberStatus } from '../types'

interface AdminMemberConsoleProps {
  currentUser: User | null
  onBackToMap: () => void
  onOpenAuth: () => void
  onToast: (msg: string) => void
}

const ROLE_META: Record<MemberRole, { label: string; badgeClass: string }> = {
  admin: { label: '系統管理員', badgeClass: 'bg-[#1C1D1F] text-[#C4F042]' },
  manager: { label: '店長決策', badgeClass: 'bg-[#E6D6FA] text-[#3B1764]' },
  staff: { label: '門市人員', badgeClass: 'bg-[#F3F4F6] text-[#374151]' },
}

export function AdminMemberConsole({
  currentUser,
  onBackToMap,
  onOpenAuth,
  onToast,
}: AdminMemberConsoleProps) {
  const [members, setMembers] = useState<MemberRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [firestoreStatus, setFirestoreStatus] = useState<'connected' | 'permission-needed' | 'offline'>('connected')
  const [cloudCount, setCloudCount] = useState(0)

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<MemberRole | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<MemberStatus | 'all'>('all')

  // Add Member Modal
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newRole, setNewRole] = useState<MemberRole>('staff')
  const [newBranch, setNewBranch] = useState('中壢廣州創始店')

  const loadMembers = useCallback(async () => {
    setLoading(true)
    const res = await fetchAllMembers(currentUser)
    setMembers(res.members)
    setFirestoreStatus(res.firestoreStatus)
    setCloudCount(res.cloudCount)
    setLoading(false)
  }, [currentUser])

  useEffect(() => {
    void loadMembers()
  }, [loadMembers])

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return members.filter((m) => {
      if (roleFilter !== 'all' && m.role !== roleFilter) return false
      if (statusFilter !== 'all' && m.status !== statusFilter) return false
      if (
        q &&
        !m.displayName.toLowerCase().includes(q) &&
        !m.email.toLowerCase().includes(q) &&
        !m.uid.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [members, searchQuery, roleFilter, statusFilter])

  const stats = useMemo(() => {
    const total = members.length
    const active = members.filter((m) => m.status === 'active').length
    const adminsAndManagers = members.filter((m) => m.role === 'admin' || m.role === 'manager').length
    const firebaseSynced = members.filter((m) => m.source === 'firebase').length
    return { total, active, adminsAndManagers, firebaseSynced }
  }, [members])

  const handleRoleChange = async (uid: string, nextRole: MemberRole) => {
    setMembers((prev) => prev.map((m) => (m.uid === uid ? { ...m, role: nextRole } : m)))
    const synced = await updateMemberRole(uid, nextRole)
    onToast(
      synced
        ? `已更新會員角色為「${ROLE_META[nextRole].label}」並同步至 Firestore`
        : `已更新會員角色為「${ROLE_META[nextRole].label}」（本機快取已保存）`,
    )
  }

  const handleToggleStatus = async (member: MemberRecord) => {
    const nextStatus: MemberStatus = member.status === 'active' ? 'disabled' : 'active'
    setMembers((prev) => prev.map((m) => (m.uid === member.uid ? { ...m, status: nextStatus } : m)))
    const synced = await updateMemberStatus(member.uid, nextStatus)
    onToast(
      `${member.displayName} 帳號已切換為「${nextStatus === 'active' ? '啟用中' : '已停用'}」${
        synced ? '（已同步雲端）' : ''
      }`,
    )
  }

  const handleSendReset = async (email: string, displayName: string) => {
    try {
      await resetPasswordByEmail(email)
      onToast(`已透過 Firebase 發送密碼重設信件給 ${displayName}（${email}）`)
    } catch (err) {
      onToast(mapFirebaseAuthError(err))
    }
  }

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim() || !newEmail.trim()) return
    const { member, syncedToCloud } = await createManualMember({
      displayName: newName,
      email: newEmail,
      role: newRole,
      storeBranch: newBranch,
    })
    setMembers((prev) => [member, ...prev])
    setAddModalOpen(false)
    setNewName('')
    setNewEmail('')
    setNewRole('staff')
    onToast(
      syncedToCloud
        ? `已新增會員「${member.displayName}」並寫入 Firebase Firestore`
        : `已新增會員「${member.displayName}」至會員總覽（本機鏡像）`,
    )
  }

  return (
    <section
      id="admin-member-console"
      aria-label="後臺管理系統會員總覽"
      className="floating-panel pointer-events-auto absolute top-4 right-4 bottom-4 left-[92px] z-[610] flex flex-col overflow-hidden rounded-[22px] bg-white"
    >
      {/* Top Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEFEF] px-7 py-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1C1D1F] text-[#C4F042]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[20px] font-bold tracking-tight text-[#1C1D1F]">
                後臺管理・系統會員總覽
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F8F7] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#4B5563] border border-[#E5E7EB]">
                <Flame className="h-3 w-3 text-[#E85D2A]" />
                Firebase: {firebaseConfig.projectId}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  firestoreStatus === 'connected'
                    ? 'bg-[#C4F042] text-[#1C1D1F]'
                    : 'bg-[#FEF3C7] text-[#92400E]'
                }`}
              >
                {firestoreStatus === 'connected' ? (
                  <>
                    <Cloud className="h-3 w-3" />
                    Firestore 已連線 ({cloudCount})
                  </>
                ) : (
                  <>
                    <CloudOff className="h-3 w-3" />
                    本機鏡像模式
                  </>
                )}
              </span>
            </div>
            <p className="mt-0.5 text-[12px] text-[#8C9199]">
              管理一四一廚房所有註冊會員、門市權限角色、帳號狀態與 Firebase 驗證重設作業
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!currentUser && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-full border border-[#1C1D1F] bg-white px-4 py-2 text-[12px] font-bold text-[#1C1D1F] transition-colors hover:bg-[#F7F8F7] cursor-pointer"
            >
              前往會員登入／註冊
            </button>
          )}
          <button
            type="button"
            id="btn-refresh-members"
            onClick={() => void loadMembers()}
            className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#1C1D1F] transition-colors hover:bg-[#F7F8F7] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            重新同步
          </button>
          <button
            type="button"
            id="btn-add-member"
            onClick={() => setAddModalOpen(true)}
            className="flex items-center gap-1.5 rounded-full bg-[#1C1D1F] px-4 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#323438] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            新增會員紀錄
          </button>
          <button
            type="button"
            onClick={onBackToMap}
            className="flex items-center gap-1.5 rounded-full bg-[#F7F8F7] px-3.5 py-2 text-[12px] font-semibold text-[#4B5563] transition-colors hover:bg-[#EAECEB] hover:text-[#1C1D1F] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回地圖
          </button>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <div className="drawer-scroll flex-1 space-y-5 overflow-y-auto px-7 py-5">
        {/* 4 KPI Summary Cards */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-[16px] bg-[#F7F8F7] p-4 border border-[#ECEEED]">
            <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#686D76]">
              <span>系統總會員數</span>
              <Users className="h-4 w-4 text-[#1C1D1F]" />
            </div>
            <div className="mt-2 font-mono text-[26px] font-bold leading-none text-[#1C1D1F]">
              {stats.total}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9199]">涵蓋廣州創始店與系統帳號</div>
          </div>

          <div className="rounded-[16px] bg-[#F7F8F7] p-4 border border-[#ECEEED]">
            <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#686D76]">
              <span>啟用中帳號</span>
              <CheckCircle2 className="h-4 w-4 text-[#4D7C0F]" />
            </div>
            <div className="mt-2 font-mono text-[26px] font-bold leading-none text-[#1C1D1F]">
              {stats.active}
            </div>
            <div className="mt-1.5 text-[11px] text-[#4D7C0F] font-semibold">
              啟用率 {stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0}%
            </div>
          </div>

          <div className="rounded-[16px] bg-[#F7F8F7] p-4 border border-[#ECEEED]">
            <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#686D76]">
              <span>管理員／店長決策</span>
              <UserCheck className="h-4 w-4 text-[#7C3AED]" />
            </div>
            <div className="mt-2 font-mono text-[26px] font-bold leading-none text-[#1C1D1F]">
              {stats.adminsAndManagers}
            </div>
            <div className="mt-1.5 text-[11px] text-[#8C9199]">具商圈展店與備料權限</div>
          </div>

          <div className="rounded-[16px] bg-[#1C1D1F] p-4 text-white">
            <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#C4F042]">
              <span>目前登入驗證狀態</span>
              <Flame className="h-4 w-4 text-[#E85D2A]" />
            </div>
            <div className="mt-2 truncate text-[16px] font-bold">
              {currentUser ? currentUser.displayName || currentUser.email : '展示預覽模式'}
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-white/65">
              {currentUser ? currentUser.email : `Firebase 雲端紀錄：${stats.firebaseSynced} 筆`}
            </div>
          </div>
        </div>

        {/* Helpful Notice if Firestore Rules haven't been opened yet */}
        {firestoreStatus === 'permission-needed' && (
          <div className="rounded-[16px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[12px] text-[#92400E]">
            <div className="font-bold">
              Firebase Authentication 已連結（專案 kitchen-14507），Firestore 集合權限尚未開放讀取
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed">
              目前後臺自動啟用本機鏡像並整合當前登入會員；若要跨裝置雲端同步所有會員列表，請至 Firebase Console → Firestore Database → Rules 允許已登入使用者讀寫{' '}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px]">users/&#123;uid&#125;</code>。
            </p>
          </div>
        )}

        {/* Search & Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[#F7F8F7] p-3 border border-[#ECEEED]">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9AA0A6]" />
            <input
              id="admin-member-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋會員姓名、電子信箱或 UID..."
              className="w-full rounded-xl border border-[#E2E4E3] bg-white py-2 pr-3.5 pl-10 text-[12.5px] text-[#1C1D1F] placeholder-[#9AA0A6] focus:border-[#1C1D1F] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', '全部角色'],
                ['admin', '系統管理員'],
                ['manager', '店長決策'],
                ['staff', '門市人員'],
              ] as [MemberRole | 'all', string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRoleFilter(val)}
                className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                  roleFilter === val
                    ? 'bg-[#1C1D1F] text-white'
                    : 'bg-white text-[#686D76] border border-[#E5E7EB] hover:text-[#1C1D1F]'
                }`}
              >
                {label}
              </button>
            ))}

            <select
              aria-label="篩選帳號狀態"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as MemberStatus | 'all')}
              className="rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#1C1D1F] focus:border-[#1C1D1F] focus:outline-none cursor-pointer"
            >
              <option value="all">全部狀態</option>
              <option value="active">僅顯示啟用中</option>
              <option value="disabled">僅顯示已停用</option>
            </select>
          </div>
        </div>

        {/* Member Overview Table */}
        <div className="overflow-hidden rounded-[18px] border border-[#ECEEED] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#EFEFEF] bg-[#F7F8F7] text-[11px] font-bold tracking-wide text-[#686D76]">
                  <th className="px-4 py-3">會員姓名 / UID</th>
                  <th className="px-4 py-3">電子信箱</th>
                  <th className="px-4 py-3">所屬門市</th>
                  <th className="px-4 py-3">權限角色</th>
                  <th className="px-4 py-3">帳號狀態</th>
                  <th className="px-4 py-3">註冊 / 最近登入</th>
                  <th className="px-4 py-3 text-right">管理操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F3F2] text-[12.5px]">
                {filteredMembers.map((member) => {
                  const isCurrentUser = currentUser?.uid === member.uid
                  return (
                    <tr
                      key={member.uid}
                      className={`transition-colors hover:bg-[#FAFAFA] ${isCurrentUser ? 'bg-[#F9FEEB]/50' : ''}`}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1C1D1F] text-[12.5px] font-bold text-[#C4F042]">
                            {member.displayName.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-[#1C1D1F]">
                              <span>{member.displayName}</span>
                              {isCurrentUser && (
                                <span className="rounded bg-[#C4F042] px-1.5 py-0.5 text-[9.5px] font-bold text-[#1C1D1F]">
                                  目前登入
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 font-mono text-[10.5px] text-[#8C9199]">
                              <span>UID: {member.uid.slice(0, 10)}</span>
                              <span
                                className={`rounded px-1 py-0.2 text-[9px] font-sans font-semibold ${
                                  member.source === 'firebase'
                                    ? 'bg-[#EEF2FF] text-[#3730A3]'
                                    : 'bg-[#F3F4F6] text-[#6B7280]'
                                }`}
                              >
                                {member.source === 'firebase' ? 'Firebase' : '示範資料'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-[12px] text-[#374151]">
                        {member.email}
                      </td>

                      <td className="px-4 py-3.5 text-[#4B5563]">{member.storeBranch}</td>

                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`${member.displayName} 權限角色`}
                          value={member.role}
                          onChange={(e) => void handleRoleChange(member.uid, e.target.value as MemberRole)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold focus:outline-none cursor-pointer ${ROLE_META[member.role].badgeClass}`}
                        >
                          <option value="admin" className="bg-white text-[#1C1D1F]">
                            系統管理員
                          </option>
                          <option value="manager" className="bg-white text-[#1C1D1F]">
                            店長決策
                          </option>
                          <option value="staff" className="bg-white text-[#1C1D1F]">
                            門市人員
                          </option>
                        </select>
                      </td>

                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(member)}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                            member.status === 'active'
                              ? 'bg-[#C4F042] text-[#1C1D1F] hover:bg-[#b5e42e]'
                              : 'bg-[#EFEFEF] text-[#686D76] hover:bg-[#E2E4E3]'
                          }`}
                        >
                          {member.status === 'active' ? '啟用中' : '已停用'}
                        </button>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-[11px] text-[#686D76]">
                        <div>註冊：{member.createdAt}</div>
                        <div className="text-[#9AA0A6]">登入：{member.lastLoginAt}</div>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleSendReset(member.email, member.displayName)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1C1D1F] transition-colors hover:border-[#1C1D1F] cursor-pointer"
                        >
                          <KeyRound className="h-3 w-3 text-[#E85D2A]" />
                          寄重設密碼信
                        </button>
                      </td>
                    </tr>
                  )
                })}

                {filteredMembers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[13px] text-[#8C9199]">
                      查無符合篩選條件的系統會員紀錄
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Manual Member Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-[900] flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onSubmit={handleCreateMember}
            onClick={(e) => e.stopPropagation()}
            className="floating-panel w-full max-w-md rounded-[22px] bg-white p-6 space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h2 className="text-[16px] font-bold text-[#1C1D1F]">新增系統會員紀錄</h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F7F8F7] cursor-pointer"
              >
                <X className="h-4 w-4 text-[#686D76]" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-bold text-[#1C1D1F]">會員姓名</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例：王大明"
                required
                className="w-full rounded-xl border border-[#E2E4E3] bg-[#F7F8F7] px-3.5 py-2.5 text-[13px] focus:border-[#1C1D1F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-bold text-[#1C1D1F]">電子信箱</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="member@141kitchen.tw"
                required
                className="w-full rounded-xl border border-[#E2E4E3] bg-[#F7F8F7] px-3.5 py-2.5 text-[13px] focus:border-[#1C1D1F] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-bold text-[#1C1D1F]">系統角色</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as MemberRole)}
                  className="w-full rounded-xl border border-[#E2E4E3] bg-[#F7F8F7] px-3 py-2.5 text-[12.5px] focus:border-[#1C1D1F] focus:bg-white focus:outline-none"
                >
                  <option value="staff">門市人員</option>
                  <option value="manager">店長決策</option>
                  <option value="admin">系統管理員</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-bold text-[#1C1D1F]">所屬門市</label>
                <input
                  type="text"
                  value={newBranch}
                  onChange={(e) => setNewBranch(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E4E3] bg-[#F7F8F7] px-3 py-2.5 text-[12.5px] focus:border-[#1C1D1F] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-full bg-[#F7F8F7] px-4 py-2 text-[12.5px] font-semibold text-[#686D76] cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#1C1D1F] px-5 py-2 text-[12.5px] font-semibold text-white hover:bg-[#323438] cursor-pointer"
              >
                儲存並同步
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
