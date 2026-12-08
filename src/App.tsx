import type { User } from 'firebase/auth'
import { CheckCircle2, Flame, MoreVertical, Store, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AdminMemberConsole } from './components/AdminMemberConsole'
import { AuthPage } from './components/AuthPage'
import { InspectorBar } from './components/InspectorBar'
import { LeftRail } from './components/LeftRail'
import { MapCanvas } from './components/MapCanvas'
import { ExpansionModule } from './components/modules/ExpansionModule'
import { ForecastModule } from './components/modules/ForecastModule'
import { MarketingModule } from './components/modules/MarketingModule'
import { OpsModule } from './components/modules/OpsModule'
import { TradeAreaModule } from './components/modules/TradeAreaModule'
import {
  analyzeSecondStore,
  evaluateAddress,
  INITIAL_LSM_CAMPAIGNS,
  INITIAL_ORDERS,
  STORE_INFO,
  ZHONGLI_H3_CELLS,
  ZHONGLI_POIS,
} from './data/zhongliData'
import { firebaseConfig, logoutFirebase, subscribeAuthState } from './lib/firebase'
import type {
  AddressJudgeResult,
  BuildingType,
  HexMetric,
  InspectorSelection,
  LsmCampaign,
  MapLayerState,
  NavModule,
  OrderItem,
  SecondStoreAnalysis,
  UserRole,
} from './types'

const MODULE_META: Record<NavModule, { title: string; subtitle: string }> = {
  ops: { title: '現場作戰', subtitle: '外送判讀・雙軌接單 SOP' },
  'trade-area': { title: '商圈熱區', subtitle: 'H3 蜂巢・大樓屬性與就業分析' },
  expansion: { title: '展店模擬', subtitle: '競品威脅・虛擬二店分食評估' },
  marketing: { title: '行銷 ROI', subtitle: '商圈分眾 LSM・核銷追蹤' },
  forecast: { title: '備料預測', subtitle: 'AI 銷量・天氣與供應鏈排程' },
  admin: { title: '系統會員總覽', subtitle: 'Firebase 會員與權限管理後臺' },
}

export function App() {
  // Firebase Authentication State
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [guestMode, setGuestMode] = useState(false)
  const [showAuthModal, setShowAuthModal] = useState(true)

  // Core Navigation & User Role
  const [activeModule, setActiveModule] = useState<NavModule>('ops')
  const [userRole, setUserRole] = useState<UserRole>('manager')
  const [menuOpen, setMenuOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  // Live Operational State
  const [orders, setOrders] = useState<OrderItem[]>(INITIAL_ORDERS)
  const [selectedOrderId, setSelectedOrderId] = useState<string>(INITIAL_ORDERS[0].id)
  const [addressResult, setAddressResult] = useState<AddressJudgeResult | null>(null)

  // Trade Area / H3 State
  const [hexMetric, setHexMetric] = useState<HexMetric>('employment')
  const [buildingFilter, setBuildingFilter] = useState<BuildingType | 'all'>('all')
  const [highEmpOnly, setHighEmpOnly] = useState(false)

  // Expansion & Virtual 2nd Store State
  const [expansionSimMode, setExpansionSimMode] = useState(false)
  const [secondStore, setSecondStore] = useState<SecondStoreAnalysis | null>(null)

  // Marketing LSM State
  const [campaigns, setCampaigns] = useState<LsmCampaign[]>(INITIAL_LSM_CAMPAIGNS)
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null)

  // Map Layer Controls
  const [layers, setLayers] = useState<MapLayerState>({
    spotlight: true,
    h3Grid: true,
    competitors: true,
    landmarks: true,
    deliveryRoutes: true,
    lsmStars: true,
  })

  // Inspector Selection & Map Camera
  const [selection, setSelection] = useState<InspectorSelection | null>({
    type: 'order',
    id: INITIAL_ORDERS[0].id,
  })
  const [flyToTarget, setFlyToTarget] = useState<{
    coords: [number, number]
    zoom?: number
    seq: number
  } | null>(null)

  // Toast Feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const triggerToast = useCallback((msg: string) => {
    setToastMessage(msg)
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr))
    }, 3600)
  }, [])

  // Subscribe to Firebase Auth state changes
  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      setCurrentUser(user)
      if (user) {
        setShowAuthModal(false)
        setGuestMode(false)
      }
    })
    return () => unsub()
  }, [])

  const flyTo = useCallback((coords: [number, number], zoom = 15) => {
    setFlyToTarget({ coords, zoom, seq: Date.now() })
  }, [])

  const handleSelectModule = useCallback(
    (mod: NavModule) => {
      setActiveModule(mod)
      setMenuOpen(false)
      if (mod !== 'expansion') {
        setExpansionSimMode(false)
      }
      if (mod !== 'marketing') {
        setActiveCampaignId(null)
      }
      if (mod === 'trade-area') {
        const topHex = [...ZHONGLI_H3_CELLS].sort((a, b) => b.employmentPop - a.employmentPop)[0]
        if (topHex) setSelection({ type: 'hex', id: topHex.h3Index })
      } else if (mod === 'ops') {
        setSelection({ type: 'order', id: selectedOrderId })
      }
    },
    [selectedOrderId],
  )

  const handleAuthAction = async () => {
    if (currentUser) {
      await logoutFirebase()
      setGuestMode(false)
      setShowAuthModal(true)
      triggerToast('已登出 Firebase 帳號')
    } else {
      setShowAuthModal(true)
    }
  }

  const handleSelectOrder = useCallback(
    (orderId: string) => {
      setSelectedOrderId(orderId)
      setSelection({ type: 'order', id: orderId })
      const order = orders.find((o) => o.id === orderId)
      if (order) {
        flyTo(order.currentRiderPos, 15)
      }
    },
    [orders, flyTo],
  )

  const handleToggleSopStep = useCallback((orderId: string, stepId: string) => {
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id !== orderId) return ord
        const updatedSteps = ord.sopSteps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s))
        const doneCount = updatedSteps.filter((s) => s.done).length
        const pct = Math.round((doneCount / updatedSteps.length) * 100)
        return {
          ...ord,
          sopSteps: updatedSteps,
          progressPct: pct,
          status: pct === 100 ? 'delivered' : ord.status === 'delivered' ? 'in-transit' : ord.status,
          statusLabel: pct === 100 ? '已送達' : ord.isGroupOrder ? '團訂外送中' : '黃金區外送中',
        }
      }),
    )
  }, [])

  const handleCheckAddress = useCallback(
    (query: string) => {
      const res = evaluateAddress(query)
      setAddressResult(res)
      setSelection({ type: 'address-check', result: res })
      flyTo(res.coords, 15)
      triggerToast(
        res.tier === 'gold'
          ? `判讀完成：${res.matchedLabel} 位於黃金免運區！`
          : res.tier === 'surcharge'
            ? `判讀完成：屬加價外送區（+$${res.deliveryFee}，起送 $${res.minOrder}）`
            : `超區警告：${res.matchedLabel} 超出 12 分鐘常態服務半徑`,
      )
    },
    [flyTo, triggerToast],
  )

  const handleSelectHex = useCallback(
    (hexId: string) => {
      setSelection({ type: 'hex', id: hexId })
      const hex = ZHONGLI_H3_CELLS.find((h) => h.h3Index === hexId)
      if (hex) {
        flyTo(hex.center, 15)
      }
    },
    [flyTo],
  )

  const handleSelectPoi = useCallback(
    (poiId: string) => {
      setSelection({ type: 'poi', id: poiId })
      const poi = ZHONGLI_POIS.find((p) => p.id === poiId)
      if (poi) {
        flyTo(poi.coords, 15)
      }
    },
    [flyTo],
  )

  const handlePlaceSecondStore = useCallback(
    (coords: [number, number], label?: string) => {
      const displayName = label ?? `自訂模擬點 (${coords[0].toFixed(3)}, ${coords[1].toFixed(3)})`
      const analysis = analyzeSecondStore(coords, displayName, ZHONGLI_H3_CELLS)
      setSecondStore(analysis)
      setSelection({ type: 'second-store' })
      flyTo(coords, 14)
      triggerToast(
        analysis.isHighRisk
          ? `分食警示：業績分食率 ${analysis.cannibalizationPct}% 超過 25% 警戒線！`
          : `選址模擬完成：分食率 ${analysis.cannibalizationPct}%，預估月營收 ${(analysis.estimatedMonthlyRev / 10000).toFixed(1)} 萬`,
      )
    },
    [flyTo, triggerToast],
  )

  const handleResetSecondStore = useCallback(() => {
    setSecondStore(null)
    setExpansionSimMode(false)
    setSelection({ type: 'order', id: selectedOrderId })
    triggerToast('已清除虛擬二店模擬點位')
  }, [selectedOrderId, triggerToast])

  const handleToggleLayer = useCallback((key: keyof MapLayerState) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const handleResetFilters = () => {
    setBuildingFilter('all')
    setHighEmpOnly(false)
    setActiveCampaignId(null)
    setAddressResult(null)
    setSecondStore(null)
    setExpansionSimMode(false)
    setMenuOpen(false)
    triggerToast('已重設所有篩選條件與地圖模擬狀態')
  }

  const highlightedCampaignHexIds = useMemo(() => {
    if (!activeCampaignId) return null
    const camp = campaigns.find((c) => c.id === activeCampaignId)
    return camp ? camp.targetHexIds : null
  }, [activeCampaignId, campaigns])

  const meta = MODULE_META[activeModule]
  const isAdminView = activeModule === 'admin'
  const isAuthGateVisible = showAuthModal && !currentUser && !guestMode

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#E8EAE6]">
      {/* Zone 3: Full-Viewport Interactive Map Canvas */}
      <div className="absolute inset-0 z-0">
        <MapCanvas
          hexCells={ZHONGLI_H3_CELLS}
          pois={ZHONGLI_POIS}
          orders={orders}
          hexMetric={hexMetric}
          buildingFilter={buildingFilter}
          highEmpOnly={highEmpOnly}
          highlightedCampaignHexIds={highlightedCampaignHexIds}
          layers={layers}
          onToggleLayer={handleToggleLayer}
          selection={selection}
          onSelectHex={handleSelectHex}
          onSelectPoi={handleSelectPoi}
          onSelectOrder={handleSelectOrder}
          addressResult={addressResult}
          onQuickAddressSearch={handleCheckAddress}
          expansionSimMode={expansionSimMode}
          secondStore={secondStore}
          onPlaceSecondStore={handlePlaceSecondStore}
          flyToTarget={flyToTarget}
        />
      </div>

      {/* Zones 1 & 2: Left Floating Dock (64px Slim Rail + 390px Drawer; collapses to 64px in Admin view) */}
      <section
        aria-label="主控制與營運資訊抽屜"
        className={`floating-panel pointer-events-auto absolute top-4 bottom-4 left-4 z-[600] flex overflow-hidden rounded-[22px] transition-all duration-200 ${
          isAdminView ? 'w-[64px]' : 'w-[454px] max-w-[calc(100vw-2rem)]'
        }`}
      >
        {/* Zone 1: 64px Slim Rail */}
        <LeftRail
          activeModule={activeModule}
          onSelectModule={handleSelectModule}
          userRole={userRole}
          onToggleRole={() => {
            const next = userRole === 'manager' ? 'staff' : 'manager'
            setUserRole(next)
            triggerToast(next === 'manager' ? '已切換至「店長決策模式」' : '已切換至「店員現場作戰模式」')
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          currentUser={currentUser}
          onAuthAction={() => void handleAuthAction()}
        />

        {/* Zone 2: 390px Primary Control & Info Drawer (hidden while full-width Admin console is open) */}
        {!isAdminView && (
          <div className="flex h-full flex-1 flex-col overflow-hidden bg-white">
            {/* Drawer Header (Exact Reference 1 Title + ⋮ button) */}
            <header className="relative flex items-center justify-between px-5 pt-5 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-[20px] font-bold tracking-tight text-[#1C1D1F] leading-none">
                    {meta.title}
                  </h1>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      userRole === 'manager'
                        ? 'bg-[#C4F042] text-[#1C1D1F]'
                        : 'bg-[#F3F4F6] text-[#4B5563]'
                    }`}
                  >
                    {userRole === 'manager' ? '店長決策' : '店員現場'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] font-medium text-[#8C9199]">
                  {currentUser
                    ? `${currentUser.displayName || currentUser.email}・${meta.subtitle}`
                    : meta.subtitle}
                </p>
              </div>

              <button
                type="button"
                id="drawer-more-menu"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="更多操作選項"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ECEEED] bg-white text-[#1C1D1F] transition-colors hover:bg-[#F7F8F7] cursor-pointer"
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div className="floating-panel absolute top-14 right-5 z-50 w-48 rounded-2xl p-1.5 text-[12px]">
                  <button
                    type="button"
                    onClick={() => handleSelectModule('admin')}
                    className="w-full rounded-xl px-3 py-2 text-left font-semibold text-[#1C1D1F] hover:bg-[#F7F8F7] cursor-pointer"
                  >
                    後臺管理・系統會員總覽
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      triggerToast('已匯出一四一廚房今日中壢商圈作戰日報 (CSV)')
                    }}
                    className="w-full rounded-xl px-3 py-2 text-left font-medium text-[#1C1D1F] hover:bg-[#F7F8F7] cursor-pointer"
                  >
                    匯出今日營運日報
                  </button>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="w-full rounded-xl px-3 py-2 text-left font-medium text-[#1C1D1F] hover:bg-[#F7F8F7] cursor-pointer"
                  >
                    重設所有篩選與模擬
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      setSettingsOpen(true)
                    }}
                    className="w-full rounded-xl px-3 py-2 text-left font-medium text-[#1C1D1F] hover:bg-[#F7F8F7] cursor-pointer"
                  >
                    門市檔案與 Firebase 狀態
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      void handleAuthAction()
                    }}
                    className="w-full rounded-xl px-3 py-2 text-left font-semibold text-[#E85D2A] hover:bg-[#FFF5F2] cursor-pointer"
                  >
                    {currentUser ? '登出目前帳號' : '會員登入／註冊'}
                  </button>
                </div>
              )}
            </header>

            {/* Module Content Body */}
            <div className="flex-1 overflow-hidden">
              {activeModule === 'ops' && (
                <OpsModule
                  orders={orders}
                  selectedOrderId={selectedOrderId}
                  onSelectOrder={handleSelectOrder}
                  onToggleSopStep={handleToggleSopStep}
                  addressResult={addressResult}
                  onCheckAddress={handleCheckAddress}
                  onToast={triggerToast}
                />
              )}

              {activeModule === 'trade-area' && (
                <TradeAreaModule
                  hexCells={ZHONGLI_H3_CELLS}
                  hexMetric={hexMetric}
                  onChangeMetric={setHexMetric}
                  buildingFilter={buildingFilter}
                  onChangeBuildingFilter={setBuildingFilter}
                  highEmpOnly={highEmpOnly}
                  onToggleHighEmpOnly={() => setHighEmpOnly((v) => !v)}
                  selectedHexId={selection?.type === 'hex' ? selection.id : null}
                  onSelectHex={handleSelectHex}
                />
              )}

              {activeModule === 'expansion' && (
                <ExpansionModule
                  expansionSimMode={expansionSimMode}
                  onToggleSimMode={() => setExpansionSimMode((v) => !v)}
                  secondStore={secondStore}
                  onPlaceSecondStore={handlePlaceSecondStore}
                  onResetSecondStore={handleResetSecondStore}
                  pois={ZHONGLI_POIS}
                  selectedPoiId={selection?.type === 'poi' ? selection.id : null}
                  onSelectPoi={handleSelectPoi}
                />
              )}

              {activeModule === 'marketing' && (
                <MarketingModule
                  campaigns={campaigns}
                  activeCampaignId={activeCampaignId}
                  onSelectCampaign={(id) => {
                    setActiveCampaignId(id)
                    if (id) {
                      const camp = campaigns.find((c) => c.id === id)
                      const firstHex = ZHONGLI_H3_CELLS.find((h) => h.h3Index === camp?.targetHexIds[0])
                      if (firstHex) flyTo(firstHex.center, 14)
                    }
                  }}
                  onCreateCampaign={(newCamp) => setCampaigns((prev) => [newCamp, ...prev])}
                  hexCells={ZHONGLI_H3_CELLS}
                  onSelectHex={handleSelectHex}
                  onToast={triggerToast}
                />
              )}

              {activeModule === 'forecast' && <ForecastModule onToast={triggerToast} />}
            </div>
          </div>
        )}
      </section>

      {/* Admin Back-Office Console (系統會員總覽) */}
      {isAdminView && (
        <AdminMemberConsole
          currentUser={currentUser}
          onBackToMap={() => handleSelectModule('ops')}
          onOpenAuth={() => {
            setGuestMode(false)
            setShowAuthModal(true)
          }}
          onToast={triggerToast}
        />
      )}

      {/* Zone 4: Bottom-Right Horizontal Inspector Bar (hidden while Admin console is open) */}
      {!isAdminView && (
        <div className="pointer-events-none absolute right-4 bottom-4 left-[486px] z-[550] hidden lg:block">
          <InspectorBar
            selection={selection}
            orders={orders}
            hexCells={ZHONGLI_H3_CELLS}
            pois={ZHONGLI_POIS}
            secondStore={secondStore}
            onActionClick={triggerToast}
            onResetSecondStore={handleResetSecondStore}
          />
        </div>
      )}

      {/* Firebase User Login / Register / Forgot Password Portal */}
      {isAuthGateVisible && (
        <AuthPage
          onAuthSuccess={(msg) => {
            setShowAuthModal(false)
            triggerToast(msg)
          }}
          onGuestPreview={() => {
            setGuestMode(true)
            setShowAuthModal(false)
            triggerToast('已進入展示預覽模式，隨時可由左側底端開啟會員登入／註冊')
          }}
        />
      )}

      {/* Live Toast Feedback Banner */}
      {toastMessage && (
        <div className="pointer-events-none fixed top-5 left-1/2 z-[950] -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full bg-[#1C1D1F] px-4 py-2.5 text-[12px] font-semibold text-white shadow-2xl">
            <CheckCircle2 className="h-4 w-4 text-[#C4F042]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Store Settings & Firebase Profile Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-[900] flex items-center justify-center bg-black/30 backdrop-blur-[2px]"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="floating-panel w-full max-w-md rounded-[22px] p-6"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#EFEFEF]">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1C1D1F] text-[#C4F042]">
                  <Store className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-[15px] font-bold text-[#1C1D1F]">{STORE_INFO.name}</h2>
                  <p className="text-[11px] text-[#686D76]">141 Kitchen Ops &amp; Trade Area Intelligence</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F7F8F7] cursor-pointer"
              >
                <X className="h-4 w-4 text-[#686D76]" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-[12.5px]">
              <div className="flex justify-between rounded-xl bg-[#F7F8F7] px-3.5 py-2.5">
                <span className="text-[#686D76]">門市地址</span>
                <span className="font-semibold text-[#1C1D1F]">{STORE_INFO.address}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#F7F8F7] px-3.5 py-2.5">
                <span className="text-[#686D76]">經緯度基準點</span>
                <span className="font-mono font-semibold text-[#1C1D1F]">
                  {STORE_INFO.coords[0]}, {STORE_INFO.coords[1]}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#F7F8F7] px-3.5 py-2.5">
                <span className="text-[#686D76]">Firebase 專案</span>
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#1C1D1F]">
                  <Flame className="h-3.5 w-3.5 text-[#E85D2A]" />
                  {firebaseConfig.projectId}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#F7F8F7] px-3.5 py-2.5">
                <span className="text-[#686D76]">目前驗證帳號</span>
                <span className="font-mono font-semibold text-[#1C1D1F]">
                  {currentUser ? currentUser.email : '展示預覽模式'}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#F7F8F7] px-3.5 py-2.5">
                <span className="text-[#686D76]">H3 空間解析度</span>
                <span className="font-mono font-semibold text-[#1C1D1F]">
                  Uber H3 Res 9 ({ZHONGLI_H3_CELLS.length} Cells)
                </span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false)
                  handleSelectModule('admin')
                }}
                className="rounded-full border border-[#1C1D1F] bg-white px-4 py-2 text-[12.5px] font-semibold text-[#1C1D1F] hover:bg-[#F7F8F7] cursor-pointer"
              >
                開啟會員後台
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-full bg-[#1C1D1F] px-5 py-2 text-[12.5px] font-semibold text-white hover:bg-[#323438] cursor-pointer"
              >
                關閉視窗
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

export default App
