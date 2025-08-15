// src/pages/FuelTheft.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiService, type Vehicle, type FuelUsageStats, type FuelReading } from "../services/api";
import BusTimeFilter from "../components/BusTimeFilter";
import FuelChart from "../components/FuelChart";
import MonitoredBusCard from "../components/MonitoredBusCard";
import { getDateRange } from "../utils/dateRangeFromTimeOption";
import FuelStatsGrid from "../components/FuelStatsGrid";
import { markFuelEvents } from "../utils/markFuelEvents";
import DataDebugger from "../components/DataDebugger";

// If your backend expects `busId` instead of `vehicleId` for /sensor, switch here
const SENSOR_ID_PARAM = "busId" as const; // change to "vehicleId" if backend needs that

type ISODate = string;

interface VehicleDetailResponse {
  id: string;
  registrationNo: string;
  driver?: { name: string };
  route?: { name: string };
  sensor?: {
    isActive: boolean;
    readings?: FuelReading[];
    alerts?: any[];
  };
  readings?: FuelReading[];
  alerts?: any[];
  events?: any[];
}

interface BusDetails {
  registrationNo: string;
  driver: string;
  route: string;
  currentFuelLevel: number;
  status: "normal" | "offline";
}

const FuelTheft: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const query = new URLSearchParams(location.search);
  const initialRegNo = query.get("bus"); // bus query param = registration number

  // bootstrap vehicles for suggestions + id mapping
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const regToId = useMemo(() => {
    const map: Record<string, string> = {};
    vehicles.forEach((v) => {
      map[v.registrationNo] = v.id;
    });
    return map;
  }, [vehicles]);

  // UI State
  const [selectedReg, setSelectedReg] = useState<string | null>(null); // registration number for UI/URL
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null); // internal id for API calls
  const [search, setSearch] = useState("");
  const [timeRange, setTimeRange] = useState("today");
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");

  const [fuelData, setFuelData] = useState<FuelReading[]>([]);
  const [busDetails, setBusDetails] = useState<BusDetails | null>(null);
  const [fuelStats, setFuelStats] = useState<FuelUsageStats | null>(null);
  const [noData, setNoData] = useState(false);

  // Load vehicles once
  useEffect(() => {
    (async () => {
      try {
        const res = await apiService.getAllVehicles();
        setVehicles(res.data || []);
      } catch (e) {
        console.error("Failed to load vehicles", e);
      }
    })();
  }, []);

  // Initialize selection from URL (?bus=REGNO)
  useEffect(() => {
    if (!initialRegNo || vehicles.length === 0) return;
    setSelectedReg(initialRegNo);
    setSearch(initialRegNo);
    const id = regToId[initialRegNo];
    setSelectedVehicleId(id || null);
  }, [initialRegNo, vehicles, regToId]);

  // Suggestions (sorted & de-duped)
  const busSuggestions = useMemo(
    () => Array.from(new Set(vehicles.map((v) => v.registrationNo))).sort(),
    [vehicles]
  );

  // When the user picks a bus in the filter
  const handleSelectBus = (regNo: string) => {
    setSelectedReg(regNo);
    setSearch(regNo);
    const id = regToId[regNo];
    setSelectedVehicleId(id || null);
    navigate(`?bus=${regNo}`, { replace: true });
  };

  useEffect(() => {
    if (!selectedVehicleId) return;

    const range = getDateRange(timeRange);
    const startDate = range?.startDate;
    const endDate = range?.endDate;

    const fetchBusData = async () => {
      try {
        const fromDate = (startDate ?? new Date(new Date().setHours(0, 0, 0, 0))).toISOString();
        const toDate = (endDate ?? new Date()).toISOString();

        const res = await apiService.getVehicleDetails(
          selectedVehicleId,
          ["readings", "alerts", "events"],
          fromDate,
          toDate
        );

        const data = res.data;
        const alerts = data.sensor?.Alert ?? data.alerts ?? [];
        const rawReadings = (data.sensor?.readings ?? data.readings ?? []) as FuelReading[];
        
        // Also fetch events specifically for this bus to ensure we get all events
        let busEvents: any[] = [];
        try {
          const eventsRes = await apiService.getHistoryByBusId(
            selectedVehicleId,
            ["THEFT", "REFUEL"], // Get specific event types
            fromDate,
            toDate
          );
          busEvents = eventsRes.data || [];
          console.log("🎯 Events from history API:", busEvents.length);
        } catch (eventError) {
          console.log("⚠️ Could not fetch events from history API, using details events");
          // Fallback to events from vehicle details
          const events = data.sensor?.Event ?? data.events ?? [];
          busEvents = events.filter((event: any) => 
            event.vehicleId === selectedVehicleId || 
            event.busId === selectedVehicleId || 
            event.bus?.id === selectedVehicleId
          );
        }

        console.log("🚨 Alerts count:", alerts.length);
        console.log("🎯 Bus events count:", busEvents.length);
        console.log("🎯 Sample bus events:", busEvents.slice(0, 3));

        // Create proper fuel readings structure
        let fuelReadings: FuelReading[] = [];
        
        if (rawReadings.length > 0) {
          // Use actual sensor readings if available
          fuelReadings = rawReadings.map((r: any) => ({
            id: r.id || `reading-${Date.now()}-${Math.random()}`,
            timestamp: r.timestamp || new Date().toISOString(),
            fuelLevel: r.fuelLevel || 0,
            type: r.type || 'NORMAL',
            eventType: r.eventType || r.type || 'NORMAL',
            description: r.description || null,
            fuelChange: r.fuelChange || null,
          }));
        } else if (alerts.length > 0) {
          // Create synthetic readings from alerts if no sensor readings
          fuelReadings = alerts.map((alert: any, index: number) => ({
            id: `synthetic-${alert.id || index}`,
            timestamp: alert.timestamp || new Date().toISOString(),
            fuelLevel: 0, // Default fuel level for alerts
            type: alert.type || 'NORMAL',
            eventType: alert.type || 'NORMAL',
            description: alert.description || null,
            fuelChange: alert.fuelChange || 0,
          }));
        }

        // Add event markers for refuel, theft, and drop events
        if (busEvents.length > 0) {
          console.log("🎯 Adding event markers for fuel chart...");
          console.log("🎯 All bus events:", busEvents);
          const eventMarkers = busEvents.map((event: any, index: number) => {
            const fuelChange = event.deltaLitres || event.fuelChange || 0;
            const eventType = event.type || 'UNKNOWN';
            console.log(`🎯 Creating event marker ${index}:`, {
              type: eventType,
              fuelChange,
              timestamp: event.timestamp,
              location: event.location
            });
            
            // Calculate a realistic fuel level based on the event type
            let fuelLevel = 75; // Default fuel level
            if (eventType === 'REFUEL' && fuelChange > 0) {
              fuelLevel = Math.min(100, 75 + fuelChange); // Refuel increases fuel level
            } else if ((eventType === 'THEFT') && fuelChange < 0) {
              fuelLevel = Math.max(0, 75 + fuelChange); // Theft/drop decreases fuel level
            }
            
            return {
              id: `event-marker-${index}`,
              timestamp: event.timestamp || new Date().toISOString(),
              fuelLevel: fuelLevel, // Use calculated fuel level
              type: 'EVENT',
              eventType: eventType, // This should be THEFT, REFUEL, or DROP
              description: event.description || null,
              fuelChange: fuelChange,
            };
          });
          
          // Merge with existing fuel readings
          fuelReadings = [...fuelReadings, ...eventMarkers];
          console.log("✅ Added event markers:", busEvents.length);
          console.log("✅ Final fuel readings with events:", fuelReadings);
        }


        // Mark fuel events if we have data
        if (fuelReadings.length > 0) {
          const readingsWithEvents = markFuelEvents(fuelReadings) as FuelReading[];
          setFuelData(readingsWithEvents);
          setNoData(false);
        } else {
          setFuelData([]);
          setNoData(true);
        }

        // Sensor status check
        let sensorStatus = true;
        try {
          const sensorRes = await apiService.getSensorStatusByBusId(selectedVehicleId);
          const sensors = sensorRes.data?.data || [];
          sensorStatus = sensors.length === 0 ? true : sensors.every((s: any) => s.isActive !== false);
        } catch {
          sensorStatus = true;
        }

        const v = vehicles.find((x) => x.id === selectedVehicleId);
        setBusDetails({
          registrationNo: data.registrationNo ?? v?.registrationNo ?? "Unknown",
          driver: data.driver?.name ?? v?.driver ?? "Unassigned",
          route: data.route?.name ?? v?.route ?? "Unknown",
          currentFuelLevel: fuelReadings.length > 0 ? (fuelReadings[fuelReadings.length - 1]?.fuelLevel as number) ?? 0 : 0,
          status: sensorStatus ? "normal" : "offline",
        });

        // Get fuel usage stats
        try {
          const usage = await apiService.getFuelUsageStats(
            selectedVehicleId,
            fromDate,
            toDate
          );
          setFuelStats(usage.data);
        } catch (usageError) {
          console.error("Error fetching fuel usage stats:", usageError);
          setFuelStats(null);
        }
      } catch (error) {
        console.error("Error fetching fuel data:", error);
        setFuelData([]);
        setBusDetails(null);
        setFuelStats(null);
        setNoData(true);
      }
    };

    fetchBusData();
  }, [selectedVehicleId, timeRange, customStart, customEnd, vehicles]);

  return (
    <div className="px-6 py-12 max-w-6xl mx-auto space-y-10 font-sans text-gray-800 dark:text-gray-100">
      <div className="text-center space-y-2">
        <h2 className="text-4xl sm:text-5xl font-extrabold text-blue-900 dark:text-blue-200">
          🚨 Fuel Theft Monitoring
        </h2>
        <p className="text-lg text-gray-600 dark:text-gray-300">
          Monitor your fleet’s fuel activity with real-time detection & analysis
        </p>
      </div>

      <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl shadow-lg p-6">
        <BusTimeFilter
          busSearch={search}
          setBusSearch={setSearch}
          selectedBusId={selectedReg}
          setSelectedBusId={(val: string | null) => {
            if (val && regToId[val]) {
              setSelectedReg(val);
              setSearch(val);
              setSelectedVehicleId(regToId[val]);
              navigate(`?bus=${encodeURIComponent(val)}`, { replace: false });
            } else {
              setSelectedReg(null);
              setSearch("");
              setSelectedVehicleId(null);
              navigate(`?`, { replace: false });
            }
          }}
          timeRange={timeRange}
          setTimeRange={setTimeRange}
          customStart={customStart}
          customEnd={customEnd}
          setCustomStart={setCustomStart}
          setCustomEnd={setCustomEnd}
          busSuggestions={busSuggestions}
        />
      </div>

      {!selectedVehicleId && (
        <div className="text-center py-24 px-4 border rounded-xl bg-gradient-to-br from-white to-blue-50 dark:from-gray-800 dark:to-gray-700 dark:border-gray-600 text-gray-600 dark:text-gray-300 animate-fade-in">
          <h3 className="text-2xl font-semibold mb-2">No Bus Selected</h3>
          <p>
            Please select a <span className="font-semibold text-blue-600 dark:text-blue-400">bus</span> and
            <span className="font-semibold text-blue-600 dark:text-blue-400"> time range</span> to view analytics.
          </p>
        </div>
      )}

      {selectedVehicleId && noData && (
        <div className="text-center py-24 px-4 border rounded-xl bg-gradient-to-br from-white to-blue-50 dark:from-gray-800 dark:to-gray-700 dark:border-gray-600 text-gray-600 dark:text-gray-300 animate-fade-in">
          <h3 className="text-2xl font-semibold mb-2">No Data Available</h3>
          <p>No fuel data found for the selected bus and time range.</p>
        </div>
      )}

      {selectedVehicleId && busDetails && !noData && (
        <MonitoredBusCard
          busId={selectedVehicleId}
          regNumber={busDetails.registrationNo}
          driver={busDetails.driver}
          route={busDetails.route}
          fuelLevel={busDetails.currentFuelLevel}
          status={busDetails.status}
          imageUrl="/src/assets/temp_bus.avif"
        />
      )}

      {selectedVehicleId && !noData && (
        <>
          <DataDebugger 
            fuelData={fuelData}
            fuelStats={fuelStats}
            busDetails={busDetails}
            selectedBus={selectedVehicleId}
          />
          <FuelChart fuelData={fuelData} busId={selectedVehicleId}
          theftTotalOverride={fuelStats?.totalFuelStolen}  />
          {fuelStats && (
            <FuelStatsGrid
              stats={{
                total_fuel_consumed: fuelStats.totalFuelConsumed,
                total_fuel_stolen: fuelStats.totalFuelStolen,
                total_fuel_refueled: fuelStats.totalFuelRefueled,
                distance_traveled: fuelStats.distanceTravelled,
                fuel_efficiency: fuelStats.fuelEfficiency,
              }}
            />
          )}
        </>
      )}
    </div>
  );
};

export default FuelTheft;
