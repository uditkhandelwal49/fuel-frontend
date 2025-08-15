import axios from 'axios';
import { API_BASE_URL } from '../config';

// Create axios instance with base configuration
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // Increased from 10000 to 30000 (30 seconds)
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('🚨 API Error Details:', {
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      message: error.message,
      config: error.config
    });
    return Promise.reject(error);
  }
);

// Types for API responses based on actual backend responses
export interface Vehicle {
  id: string;
  registrationNo: string;
  driver?: string;
  route?: string;
  externalVehicleId?: string;
  model?: string;
  tankSize?: number;
  mileageEst?: number;
  createdAt?: string;
  routeId?: string;
  sensorStatus?: string;
  sensorLastSeen?: string;
}

export interface VehicleDetails {
  id: string;
  registrationNo: string;
  externalVehicleId?: string;
  model?: string;
  tankSize?: number;
  mileageEst?: number;
  createdAt?: string;
  routeId?: string;
  driver?: { 
    id: string;
    name: string;
    phone: string;
    licenseNo: string;
    createdAt: string;
    vehicleId: string;
  };
  route?: { 
    id: string;
    name: string;
    startPoint: string;
    endPoint: string;
    createdAt: string;
  };
  sensor?: {
    id: string;
    sensorCode: string;
    status: string;
    isActive: boolean;
    installedAt: string;
    lastSeen: string;
    vehicleId: string;
    Alert: Alert[];
    readings: FuelReading[];
    History: HistoryRecord[];
    Event: Event[];
  };
  readings?: FuelReading[];
  alerts?: Alert[];
  events?: Event[];
  range?: {
    from: string;
    to: string;
  };
}

export interface SensorStatus {
  sensorId: string;
  sensorCode: string;
  sensorStatus: string;
  isActive: boolean;
  lastSeen: string;
  vehicle: {
    id: string;
    registrationNo: string;
  };
  healthEvents: Array<{
    id: string;
    timestamp: string;
    description: string;
    locationLat: number;
    locationLong: number;
  }>;
}

export interface SensorResponse {
  range: {
    from: string;
    to: string;
  };
  data: SensorStatus[];
}

export interface FuelUsageStats {
  totalFuelConsumed: number;
  totalFuelStolen: number;
  totalFuelRefueled: number;
  distanceTravelled: number;
  fuelEfficiency: number;
}

export interface HistoryRecord {
  id: string;
  type: string;
  timestamp: string;
  description: string;
  fuelLevel: number;
  fuelDropLitres: number | null;
  location: {
    lat: number;
    long: number;
  };
  bus: {
    id: string;
    registrationNo: string;
    driver: string;
    route: string;
  };
}

export interface SummaryMetrics {
  id: string;
  fromDate: string;
  toDate: string;
  sFuelLevel: number;
  eFuelLevel: number;
  totalFuelConsumed: number;
  totalFuelFills: number;
  totalFuelDrops: number;
  kmpl: number;
  totalDistanceKm: number;
  totalRunningHours: number;
  totalIdleHours: number;
  totalStoppageHours: number;
  dropAlert: boolean;
  fillAlert: boolean;
}

export interface FuelReading {
  id?: string;
  timestamp: string | number | Date;
  fuelLevel: number;
  type?: string | null;
  eventType?: string | null;
  fuelChange?: number | null;
  description?: string | null;
  [key: string]: unknown;
}

export interface Alert {
  id: string;
  type: string;
  timestamp: string;
  description?: string;
  vehicleId?: string;
  busId?: string;
  fuelChange?: number;
  location?: {
    latitude: number;
    longitude: number;
  };
}

export interface Event {
  id: string;
  type: string;
  timestamp: string;
  description?: string;
  vehicleId?: string;
  busId?: string;
}

// API service functions
export const apiService = {
  // Health Check
  healthCheck: () => api.get('/health'),

  // Vehicles
  getAllVehicles: () => api.get<Vehicle[]>('/vehicles'),
  
  getVehicleDetails: (
    vehicleId: string, 
    include?: string[], 
    fromDate?: string, 
    toDate?: string
  ) => {
    const params: Record<string, string> = {};
    if (include?.length) params.include = include.join(',');
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    
    return api.get<VehicleDetails>(`/vehicles/${vehicleId}/details`, { params });
  },

  // Sensor Management
  getAllSensorStatus: () => api.get<SensorResponse>('/sensor'),
  
  getSensorStatusByBusId: (busId: string) => 
    api.get<SensorResponse>('/sensor', { params: { busId } }),
  
  getSensorStatusByStatus: (
    status: string, 
    fromDate?: string, 
    toDate?: string
  ) => {
    const params: Record<string, string> = { status };
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    
    return api.get<SensorResponse>('/sensor', { params });
  },

  // Fuel Usage
  getFuelUsageStats: (
    busId: string, 
    fromDate?: string, 
    toDate?: string
  ) => {
    const params: Record<string, string> = { busId };
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    
    return api.get<FuelUsageStats>('/fuelusage', { params });
  },

  // History & Events
  getAllHistory: (
    limit = 100, 
    offset = 0, 
    sort = 'desc'
  ) => {
    const params = { limit, offset, sort };
    return api.get<HistoryRecord[]>('/history', { params });
  },
  
  getHistoryByType: (
    types: string[], 
    fromDate?: string, 
    toDate?: string
  ) => {
    const params: Record<string, string> = { 
      type: types.join(',') 
    };
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    
    return api.get<HistoryRecord[]>('/history', { params });
  },
  
  getHistoryByBusId: (
    busId: string,
    types?: string[],
    fromDate?: string,
    toDate?: string
  ) => {
    const params: Record<string, string> = { busId };
    if (types?.length) params.type = types.join(',');
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    
    return api.get<HistoryRecord[]>('/history', { params });
  },
  
  getHistoryBySensor: (
    sensorId: string, 
    limit = 50
  ) => {
    const params = { sensorId, limit };
    return api.get<HistoryRecord[]>('/history', { params });
  },

  // Summary Metrics
  getSummaryMetrics: (
    busId: string, 
    fromDate?: string, 
    toDate?: string,
    generate = false
  ) => {
    const params: Record<string, string> = { busId, generate: generate.toString() };
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    
    return api.get<SummaryMetrics[]>('/summarymatrix', { params });
  },

  // Alerts endpoint (for compatibility with existing frontend)
  getAllAlerts: () => api.get<HistoryRecord[]>('/history?type=THEFT,REFUEL,DROP'),
  
  getAlertsByVehicle: (
    vehicleId: string, 
    fromDate?: string, 
    toDate?: string
  ) => {
    const params: Record<string, string> = { vehicleId };
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    
    return api.get<HistoryRecord[]>('/history', { params });
  },
};

export default api;
