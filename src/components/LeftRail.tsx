import type { User } from 'firebase/auth'
import {
  ChefHat,
  GitBranch,
  Hexagon,
  LogIn,
  LogOut,
  Megaphone,
  Settings,
  ShieldCheck,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react'
import type { NavModule, UserRole } from '../types'

interface LeftRailProps {
  activeModule: NavModule
  onSelectModule: (mod: NavModule) => void
  userRole: UserRole
  onToggleRole: () => void
  onOpenSettings: () => void
  currentUser: User | null
  onAuthAction: () => void
}

const NAV_ITEMS: { id: NavModule; label: string; shortLabel: string; icon: typeof Truck }[] = [
  { id: 'ops', label: '現場作戰・外送與 SOP', shortLabel: '現場', icon: Truck },
  { id: 'trade-area', label: '商圈熱區・H3 蜂巢分析', shortLabel: '商圈', icon: Hexagon },
  { id: 'expansion', label: '展店模擬・競品與分食', shortLabel: '展店', icon: GitBranch },
  { id: 'marketing', label: '行銷 ROI・LSM 分眾推廣', shortLabel: '行銷', icon: Megaphone },
  { id: 'forecast', label: '備料預測・AI 智慧排程', shortLabel: '備料', icon: ChefHat },
  { id: 'admin', label: '後臺管理・系統會員總覽', shortLabel: '會員', icon: ShieldCheck },
]

export function LeftRail({
  activeModule,
  onSelectModule,
  userRole,
  onToggleRole,
  onOpenSettings,
  currentUser,
  onAuthAction,
}: LeftRailProps) {
  return (
    <aside
      aria-label="核心功能導航列"
      className="flex h-full w-[64px] shrink-0 flex-col items-center justify-between border-r border-[#EBECEB] bg-white py-5 select-none"
    >
      {/* Top 141 Kitchen Minimalist Circular Logo (Ref 1 style) */}
      <button
        type="button"
        onClick={() => onSelectModule('ops')}
        title="一四一廚房｜廣州路141號"
        className="group relative flex h-10 w-10 items-center justify-center rounded-full border-[1.75px] border-[#1C1D1F] bg-white transition-transform duration-200 hover:scale-105 cursor-pointer"
      >
        <svg viewBox="0 0 36 36" className="h-7 w-7 text-[#1C1D1F]" fill="none" aria-hidden="true">
          <polygon
            points="18,4 30,11 30,25 18,32 6,25 6,11"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <text
            x="18"
            y="21.5"
            textAnchor="middle"
            fill="currentColor"
            fontSize="10.5"
            fontWeight="700"
            fontFamily="Inter, sans-serif"
            letterSpacing="-0.5"
          >
            141
          </text>
        </svg>
        <span className="pointer-events-none absolute left-[54px] z-50 whitespace-nowrap rounded-lg bg-[#1C1D1F] px-2.5 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
          一四一廚房 141 Kitchen
        </span>
      </button>

      {/* Middle 6 Core Module Icons (5 Ops + Admin Member Overview) */}
      <nav className="flex flex-col items-center gap-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = activeModule === item.id
          return (
            <button
              key={item.id}
              type="button"
              id={`nav-${item.id}`}
              onClick={() => onSelectModule(item.id)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`group relative flex h-11 w-11 flex-col items-center justify-center rounded-xl transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-[#1C1D1F] text-white shadow-sm'
                  : 'text-[#8C9199] hover:bg-[#F4F5F4] hover:text-[#1C1D1F]'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.1 : 1.75} />
              <span className="mt-0.5 text-[9px] font-semibold tracking-tight leading-none">
                {item.shortLabel}
              </span>

              <span className="pointer-events-none absolute left-[56px] z-50 whitespace-nowrap rounded-lg bg-[#1C1D1F] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                {item.label}
              </span>
            </button>
          )
        })}
      </nav>

      {/* Bottom Role Switcher, Settings & Firebase Auth Sign-In / Sign-Out */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          id="btn-toggle-role"
          onClick={onToggleRole}
          title={userRole === 'manager' ? '目前：店長決策模式（點擊切換店員模式）' : '目前：店員現場模式（點擊切換店長決策模式）'}
          className={`group relative flex h-9 w-9 items-center justify-center rounded-xl border transition-all cursor-pointer ${
            userRole === 'manager'
              ? 'border-[#1C1D1F] bg-[#C4F042] text-[#1C1D1F]'
              : 'border-[#E5E7EB] bg-[#F7F8F7] text-[#1C1D1F] hover:bg-[#EFEFEF]'
          }`}
        >
          {userRole === 'manager' ? (
            <UserCheck className="h-[17px] w-[17px]" strokeWidth={2} />
          ) : (
            <Users className="h-[17px] w-[17px]" strokeWidth={1.85} />
          )}
          <span className="pointer-events-none absolute left-[54px] z-50 whitespace-nowrap rounded-lg bg-[#1C1D1F] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
            {userRole === 'manager' ? '店長決策模式（點擊切換）' : '店員現場模式（點擊切換）'}
          </span>
        </button>

        <button
          type="button"
          id="btn-open-settings"
          onClick={onOpenSettings}
          aria-label="門市系統設定"
          className="group relative flex h-9 w-9 items-center justify-center rounded-xl text-[#8C9199] transition-colors hover:bg-[#F4F5F4] hover:text-[#1C1D1F] cursor-pointer"
        >
          <Settings className="h-[18px] w-[18px]" strokeWidth={1.75} />
          <span className="pointer-events-none absolute left-[54px] z-50 whitespace-nowrap rounded-lg bg-[#1C1D1F] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
            門市資訊與 Firebase 設定
          </span>
        </button>

        <button
          type="button"
          id="btn-auth-action"
          onClick={onAuthAction}
          aria-label={currentUser ? '登出帳號' : '登入／註冊帳號'}
          className={`group relative flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
            currentUser
              ? 'bg-[#F7F8F7] text-[#1C1D1F] hover:bg-[#FEE2E2] hover:text-[#B91C1C]'
              : 'bg-[#1C1D1F] text-[#C4F042] hover:bg-[#323438]'
          }`}
        >
          {currentUser ? (
            <LogOut className="h-[17px] w-[17px]" strokeWidth={1.9} />
          ) : (
            <LogIn className="h-[17px] w-[17px]" strokeWidth={2} />
          )}
          <span className="pointer-events-none absolute left-[54px] z-50 whitespace-nowrap rounded-lg bg-[#1C1D1F] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
            {currentUser
              ? `登出 ${currentUser.displayName || currentUser.email}`
              : '前往會員登入／註冊'}
          </span>
        </button>
      </div>
    </aside>
  )
}
