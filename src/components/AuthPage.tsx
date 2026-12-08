import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react'
import { useState } from 'react'
import {
  firebaseConfig,
  loginWithEmail,
  mapFirebaseAuthError,
  registerWithEmail,
  resetPasswordByEmail,
} from '../lib/firebase'

export type AuthViewMode = 'login' | 'register' | 'forgot'

interface AuthPageProps {
  initialMode?: AuthViewMode
  onAuthSuccess: (message: string) => void
  onGuestPreview: () => void
}

export function AuthPage({
  initialMode = 'login',
  onAuthSuccess,
  onGuestPreview,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthViewMode>(initialMode)

  // Form fields
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Feedback states
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const switchMode = (next: AuthViewMode) => {
    setMode(next)
    setErrorMsg(null)
    setSuccessMsg(null)
  }

  const passwordStrength = (() => {
    if (!password) return { label: '', pct: 0, color: '#E5E7EB' }
    let score = 0
    if (password.length >= 6) score += 1
    if (password.length >= 10) score += 1
    if (/[A-Z]/.test(password) || /\d/.test(password)) score += 1
    if (/[^A-Za-z0-9]/.test(password)) score += 1
    if (score <= 1) return { label: '偏弱（至少 6 碼）', pct: 28, color: '#E85D2A' }
    if (score === 2) return { label: '中等', pct: 62, color: '#F59E0B' }
    return { label: '高強度', pct: 100, color: '#65A30D' }
  })()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    if (!email.trim()) {
      setErrorMsg('請輸入電子信箱。')
      return
    }

    if (mode === 'forgot') {
      setSubmitting(true)
      try {
        await resetPasswordByEmail(email)
        setSuccessMsg(`已發送密碼重設信件至 ${email.trim()}，請至信箱點擊重設連結。`)
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err))
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (mode === 'register' && !name.trim()) {
      setErrorMsg('請輸入您的姓名。')
      return
    }

    if (password.length < 6) {
      setErrorMsg('密碼長度至少須為 6 個字元。')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'register') {
        await registerWithEmail(name, email, password)
        onAuthSuccess(`歡迎加入一四一廚房，${name.trim()}！帳號已同步至 Firebase。`)
      } else {
        const user = await loginWithEmail(email, password)
        onAuthSuccess(`歡迎回來，${user.displayName || email.split('@')[0]}！`)
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      id="auth-gate-overlay"
      className="fixed inset-0 z-[750] flex items-center justify-center bg-[#1C1D1F]/28 p-4 backdrop-blur-[5px]"
    >
      <div className="floating-panel w-full max-w-[430px] overflow-hidden rounded-[24px] bg-white p-7">
        {/* Brand Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border-[1.75px] border-[#1C1D1F] bg-white">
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
            </div>
            <div>
              <h1 className="text-[19px] font-bold tracking-tight text-[#1C1D1F]">
                一四一廚房營運系統
              </h1>
              <p className="text-[11px] font-medium text-[#8C9199]">
                141 Kitchen Ops &amp; Trade Area Intelligence
              </p>
            </div>
          </div>

          <span
            title={`Connected Firebase Project: ${firebaseConfig.projectId}`}
            className="inline-flex items-center gap-1 rounded-full bg-[#F7F8F7] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#4B5563] border border-[#E5E7EB]"
          >
            <Flame className="h-3 w-3 text-[#E85D2A]" />
            {firebaseConfig.projectId}
          </span>
        </div>

        {/* Mode Switcher (Login / Register Pill Tabs matching Reference 1) */}
        {mode !== 'forgot' ? (
          <div className="mt-6 grid grid-cols-2 rounded-full bg-[#F4F5F4] p-1">
            <button
              type="button"
              id="auth-tab-login"
              onClick={() => switchMode('login')}
              className={`h-[40px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#1C1D1F] text-white shadow-sm'
                  : 'text-[#686D76] hover:text-[#1C1D1F]'
              }`}
            >
              會員登入
            </button>
            <button
              type="button"
              id="auth-tab-register"
              onClick={() => switchMode('register')}
              className={`h-[40px] rounded-full text-[13px] font-semibold transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#1C1D1F] text-white shadow-sm'
                  : 'text-[#686D76] hover:text-[#1C1D1F]'
              }`}
            >
              註冊新帳號
            </button>
          </div>
        ) : (
          <div className="mt-6 flex items-center justify-between rounded-[14px] bg-[#F7F8F7] px-4 py-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#E85D2A]" />
              <span className="text-[13px] font-bold text-[#1C1D1F]">重設登入密碼</span>
            </div>
            <button
              type="button"
              id="auth-back-login"
              onClick={() => switchMode('login')}
              className="flex items-center gap-1 text-[12px] font-semibold text-[#686D76] hover:text-[#1C1D1F] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              返回登入
            </button>
          </div>
        )}

        {/* Alert Banners */}
        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12px] text-[#B91C1C]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#BEF264] bg-[#F7FEE7] px-3.5 py-2.5 text-[12px] text-[#3F6212]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {/* Name Field (Register Only) */}
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-input-name" className="mb-1.5 block text-[12px] font-bold text-[#1C1D1F]">
                姓名
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9AA0A6]" />
                <input
                  id="auth-input-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="請輸入您的真實姓名（例：陳志豪）"
                  autoComplete="name"
                  required
                  className="w-full rounded-xl border border-[#E2E4E3] bg-[#F7F8F7] py-2.5 pr-3.5 pl-10 text-[13px] text-[#1C1D1F] placeholder-[#9AA0A6] transition-colors focus:border-[#1C1D1F] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Email Field (All Modes) */}
          <div>
            <label htmlFor="auth-input-email" className="mb-1.5 block text-[12px] font-bold text-[#1C1D1F]">
              電子信箱
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9AA0A6]" />
              <input
                id="auth-input-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@141kitchen.tw"
                autoComplete="email"
                required
                className="w-full rounded-xl border border-[#E2E4E3] bg-[#F7F8F7] py-2.5 pr-3.5 pl-10 text-[13px] text-[#1C1D1F] placeholder-[#9AA0A6] transition-colors focus:border-[#1C1D1F] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Password Field (Login & Register) */}
          {mode !== 'forgot' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="auth-input-password" className="text-[12px] font-bold text-[#1C1D1F]">
                  密碼
                </label>
                <button
                  type="button"
                  id="auth-btn-forgot"
                  onClick={() => switchMode('forgot')}
                  className="text-[11.5px] font-semibold text-[#E85D2A] hover:underline cursor-pointer"
                >
                  忘記密碼？
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9AA0A6]" />
                <input
                  id="auth-input-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? '請設定至少 6 位數密碼' : '請輸入登入密碼'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  className="w-full rounded-xl border border-[#E2E4E3] bg-[#F7F8F7] py-2.5 pr-10 pl-10 text-[13px] text-[#1C1D1F] placeholder-[#9AA0A6] transition-colors focus:border-[#1C1D1F] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? '隱藏密碼' : '顯示密碼'}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[#8C9199] hover:text-[#1C1D1F] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* Password Strength Indicator on Register */}
              {mode === 'register' && password.length > 0 && (
                <div className="mt-2">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFEFEF]">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{ width: `${passwordStrength.pct}%`, backgroundColor: passwordStrength.color }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[10.5px] text-[#686D76]">
                    <span>密碼強度</span>
                    <span className="font-semibold" style={{ color: passwordStrength.color }}>
                      {passwordStrength.label}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === 'forgot' && (
            <p className="text-[11.5px] leading-relaxed text-[#686D76]">
              輸入您註冊時使用的電子信箱，系統將透過 Firebase Authentication 發送密碼重設連結至您的信箱。
            </p>
          )}

          {/* Primary Submit Button */}
          <button
            type="submit"
            id="auth-submit-btn"
            disabled={submitting}
            className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1C1D1F] text-[13.5px] font-bold text-white transition-colors hover:bg-[#323438] disabled:opacity-60 cursor-pointer"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login'
              ? '立即登入系統'
              : mode === 'register'
                ? '完成註冊並進入系統'
                : '發送重設密碼信件'}
          </button>
        </form>

        {/* Footer Secondary Controls */}
        <div className="mt-5 border-t border-[#EFEFEF] pt-4 text-center">
          <div className="text-[11.5px] text-[#686D76]">
            {mode === 'login' ? (
              <>
                還沒有門市帳號？
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="ml-1 font-bold text-[#1C1D1F] underline cursor-pointer"
                >
                  立即註冊
                </button>
              </>
            ) : (
              <>
                已經擁有帳號？
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="ml-1 font-bold text-[#1C1D1F] underline cursor-pointer"
                >
                  直接登入
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            id="auth-guest-preview"
            onClick={onGuestPreview}
            className="mt-3 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8F7] py-2 text-[12px] font-semibold text-[#4B5563] transition-colors hover:border-[#1C1D1F] hover:text-[#1C1D1F] cursor-pointer"
          >
            先以店長展示模式進入系統（免登入預覽）
          </button>
        </div>
      </div>
    </div>
  )
}
