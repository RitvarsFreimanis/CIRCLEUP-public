export interface SmartbinData {
  category?: string
  name?: string
}

export interface CreateSmartbinPayload {
  id: string
  householdId: string
  category: 'General' | 'Food' | 'Electronics' | 'Textile' | 'Packaging'
  name: string
}

export interface UpdateSmartbinPayload {
  id: string
  category?: 'General' | 'Food' | 'Electronics' | 'Textile' | 'Packaging'
  name?: string
}

export interface DeleteSmartbinPayload {
  id: string
}

export interface SmartbinDataPoint {
  timestamp: string
  weight: number
}

export interface SmartbinTimeSeriesResponse {
  success: boolean
  error?: string
  data: Array<SmartbinDataPoint> | null
}

export interface SmartbinMetrics {
  totalWeight: number
  weightDiff: number
  co2Avoided: number
  lastUpdated: number | null
}

export interface SmartbinMetricsResponse {
  success: boolean
  error?: string
  metrics: SmartbinMetrics | null
}

export interface SmartbinTimeSeriesData {
  date: string
  weight: number
}

export interface SmartbinTimeSeriesResponse {
  success: boolean
  error?: string
  data: Array<SmartbinTimeSeriesData> | null
}

export type TimeRange =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'all'
  | 'lastEntry'
