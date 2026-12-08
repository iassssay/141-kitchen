export type NavModule = 'ops' | 'trade-area' | 'expansion' | 'marketing' | 'forecast' | 'admin'

export type UserRole = 'staff' | 'manager'

export type MemberRole = 'admin' | 'manager' | 'staff'

export type MemberStatus = 'active' | 'disabled'

export interface MemberRecord {
  uid: string
  displayName: string
  email: string
  role: MemberRole
  status: MemberStatus
  storeBranch: string
  createdAt: string
  lastLoginAt: string
  source: 'firebase' | 'local'
}

export type HexMetric = 'potential' | 'residential' | 'employment' | 'orders'

export type BasemapStyle = 'hybrid-spotlight' | 'google-street' | 'google-terrain'

export type BuildingType = 'office' | 'industrial' | 'campus' | 'residential'

export type DeliveryZoneTier = 'gold' | 'surcharge' | 'out-of-zone'

export interface H3CellData {
  h3Index: string
  shortId: string
  blockName: string
  zoneArea: string
  center: [number, number]
  boundary: [number, number][]
  insetBoundary: [number, number][]
  distanceKm: number
  inServiceArea: boolean
  inWalkZone: boolean
  // 4 core metrics
  potentialScore: number // 0 - 100
  residentialPop: number // 80 - 3400
  employmentPop: number // 60 - 3200
  historicalOrders: number // monthly orders 5 - 420
  // Building attributes
  dominantBuilding: BuildingType
  buildingMix: Record<BuildingType, number> // percentages summing to 100
  competitorCount: number
  lsmCampaignId?: string
  lsmStarBadge?: boolean
  lsmRoiPct?: number
  lsmRedemptionRate?: number
  offPeakAdvice: string
}

export type PoiCategory =
  | 'bento'
  | 'beef-noodle'
  | 'buffet'
  | 'fastfood'
  | 'landmark-school'
  | 'landmark-transit'
  | 'landmark-cvs'

export interface PoiItem {
  id: string
  name: string
  category: PoiCategory
  categoryLabel: string
  isCompetitor: boolean
  coords: [number, number]
  address: string
  distanceKm: number
  avgTicket: number
  threatLevel?: '高' | '中' | '低'
  lunchTraffic: string
  strategyNote: string
}

export interface SopCheckItem {
  id: string
  label: string
  detail: string
  timeTarget: string
  done: boolean
}

export interface OrderItem {
  id: string
  orderCode: string
  customerName: string
  destinationName: string
  destinationAddress: string
  coords: [number, number]
  routePoints: [number, number][]
  currentRiderPos: [number, number]
  currentLocationName: string
  amount: number
  boxCount: number
  isGroupOrder: boolean // >= 3000 NTD
  zoneTier: DeliveryZoneTier
  status: 'in-transit' | 'packed' | 'preparing' | 'delivered'
  statusLabel: string
  progressPct: number // 0 - 100
  departedAt: string
  etaMinutes: number
  distanceKm: number
  courierName: string
  courierPhone: string
  courierInitials: string
  taxId?: string
  insulatedBoxes?: number
  prepLeadMinutes: number
  lastUpdate: string
  sopSteps: SopCheckItem[]
}

export interface AddressPreset {
  id: string
  label: string
  address: string
  coords: [number, number]
  note: string
}

export interface AddressJudgeResult {
  query: string
  matchedLabel: string
  coords: [number, number]
  distanceKm: number
  etaMinutes: number
  tier: DeliveryZoneTier
  deliveryFee: number
  minOrder: number
  railwayCrossed: boolean
  advice: string
}

export interface LsmCampaign {
  id: string
  name: string
  targetTag: string
  targetBuilding: BuildingType
  offerTitle: string
  couponCode: string
  status: 'active' | 'scheduled' | 'top-roi'
  targetHexCount: number
  targetHexIds: string[]
  sentCount: number
  redeemedCount: number
  redemptionRate: number
  costNtd: number
  revenueNtd: number
  roiPct: number
  bestHexName: string
}

export interface ForecastDay {
  dayLabel: string
  dateStr: string
  historicalOrders: number
  predictedOrders: number
  rainProb: number
  tempC: number
  isTomorrow?: boolean
}

export interface PrepRequirement {
  id: string
  item: string
  category: '主食' | '肉品醃製' | '時蔬配菜' | '包材與外送'
  baseQty: number
  unit: string
  supplierNote: string
  leadAction: string
}

export interface SecondStoreCandidate {
  id: string
  name: string
  coords: [number, number]
  rentEstimate: number
  note: string
}

export interface SecondStoreAnalysis {
  name: string
  coords: [number, number]
  coveredHexIds: string[]
  overlappingHexIds: string[]
  newHexIds: string[]
  newPopulation: number
  estimatedMonthlyRev: number
  cannibalizationPct: number
  isHighRisk: boolean
  recommendation: string
}

export interface MapLayerState {
  spotlight: boolean
  h3Grid: boolean
  competitors: boolean
  landmarks: boolean
  deliveryRoutes: boolean
  lsmStars: boolean
}

export type InspectorSelection =
  | { type: 'order'; id: string }
  | { type: 'hex'; id: string }
  | { type: 'poi'; id: string }
  | { type: 'second-store' }
  | { type: 'address-check'; result: AddressJudgeResult }
