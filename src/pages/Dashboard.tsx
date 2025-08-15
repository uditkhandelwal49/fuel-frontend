// src/pages/Dashboard.tsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { BusFront } from "lucide-react";
import { apiService, type FuelUsageStats, type Alert, type FuelReading } from "../services/api";
import { getDateRange } from "../utils/dateRangeFromTimeOption";
import MonitoredBusCard from "../components/MonitoredBusCard";
import FuelChart from "../components/FuelChart";
import FuelStatsGrid from "../components/FuelStatsGrid";
import StatCards from "../components/StatCards";
import DataDebugger from "../components/DataDebugger";
import ApiTester from "../components/ApiTester";
import CountUp from "react-countup";
import busImage from "../assets/bus1.jpg";
import DashboardTimeFilter from "../components/DashboardTimeFilter";
import type { TimeRangeValue } from "../components/DashboardTimeFilter";

interface Bus {
  id: string;
  registrationNo: string;
  driver?: string;
  route?: string;
}

interface BusCard {
  busId: string;
  registrationNo: string;
  driverName: string;
  routeName: string;
  fuelLevel: number;
  status: "normal" | "offline" | "alert";
  hasTheft?: boolean;
}

interface BusEvent {
  id: string;
  type: string;
  timestamp: string;
  vehicleId?: string;
  busId?: string;
  bus?: { id: string };
  deltaLitres?: number;
  fuelChange?: number;
  location?: any;
}

const Dashboard: React.FC = () => {
  const [topBuses, setTopBuses] = useState<BusCard[]>([]);
  const [totalBuses, setTotalBuses] = useState(0);
  const [selectedBus, setSelectedBus] = useState<string | null>(null);
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [fuelData, setFuelData] = useState<FuelReading[]>([]);
  const [events, setEvents] = useState<Alert[]>([]);
  const [fuelStats, setFuelStats] = useState<FuelUsageStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<TimeRangeValue>("today");
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");
  const chartRef = useRef<HTMLDivElement>(null);

  // Map regNo -> busId for quick lookups (used when alerts reference registration)
  const regToId = useMemo(() => {
    const map: Record<string, string> = {};
    topBuses.forEach((bus) => {
      map[bus.registrationNo] = bus.busId;
    });
    return map;
  }, [topBuses]);

  // --- Fetch details for selected bus ---
  const fetchBusDetails = useCallback(
    async (busId: string, range: { startDate?: Date; endDate?: Date }) => {
      if (!busId || !range?.startDate || !range?.endDate) {
        setFuelData([]);
        setEvents([]);
        setFuelStats(null);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const fromDate = range.startDate.toISOString();
        const toDate = range.endDate.toISOString();

        console.log(`🔍 Fetching details for bus ${busId} from ${fromDate} to ${toDate}`);

        const detailsRes = await apiService.getVehicleDetails(
          busId,
          ["readings", "alerts", "sensor", "events"], // Include events
          fromDate,
          toDate
        );

        const details = detailsRes.data;
        console.log("📊 Bus details received:", details);

        // Also fetch events specifically for this bus to ensure we get all events
        let busEvents: any[] = [];
        try {
          const eventsRes = await apiService.getHistoryByBusId(
            busId,
            ["THEFT", "REFUEL"], // Get specific event types
            fromDate,
            toDate
          );
          busEvents = eventsRes.data || [];
          console.log("🎯 Events from history API:", busEvents.length);
        } catch (eventError) {
          console.log("⚠️ Could not fetch events from history API, using details events");
          // Fallback to events from vehicle details
          const events: any[] = details.sensor?.Event || details.events || [];
          busEvents = events.filter(event => 
            event.vehicleId === busId || 
            event.busId === busId || 
            event.bus?.id === busId
          );
        }

        const fuelRes = await apiService.getFuelUsageStats(
          busId,
          fromDate,
          toDate
        );

        const fuelStats = fuelRes.data;
        console.log("⛽ Fuel stats received:", fuelStats);

        // Extract readings and alerts from either sensor or direct
        const rawReadings: FuelReading[] = details.sensor?.readings || details.readings || [];
        const alerts: Alert[] = details.sensor?.Alert || details.alerts || [];

        console.log("📈 Raw readings count:", rawReadings.length);
        console.log("🚨 Alerts count:", alerts.length);
        console.log("🎯 Bus events count:", busEvents.length);
        console.log("🎯 Sample bus events:", busEvents.slice(0, 3));

        // If no readings but we have alerts, generate synthetic readings
        let fuelData: FuelReading[] = rawReadings;
        if (rawReadings.length === 0 && alerts.length > 0) {
          console.log("🔄 Generating synthetic fuel readings from alerts...");
          fuelData = alerts.map((alert, index) => ({
            id: `synthetic-${index}`,
            fuelLevel: alert.fuelChange ? Math.max(0, 100 + alert.fuelChange) : 50,
            timestamp: alert.timestamp,
            vehicleId: busId,
            sensorId: details.sensor?.id || 'unknown',
            location: alert.location || 'Unknown',
            fuelChange: alert.fuelChange || 0,
            eventType: alert.type || 'UNKNOWN',
            createdAt: alert.timestamp,
            updatedAt: alert.timestamp,
          }));
          console.log("✅ Generated synthetic readings:", fuelData.length);
        }

        // Process events to add fuel change markers
        if (busEvents.length > 0) {
          console.log("🎯 Processing bus events for fuel chart markers...");
          console.log("🎯 All bus events:", busEvents);
          
          // Create fuel readings from events if we don't have sensor readings
          if (fuelData.length === 0) {
            fuelData = busEvents.map((event, index) => {
              const fuelChange = event.deltaLitres || event.fuelChange || 0;
              const eventType = event.type || 'UNKNOWN';
              console.log(`🎯 Creating fuel reading from event ${index}:`, {
                type: eventType,
                fuelChange,
                timestamp: event.timestamp,
                location: event.location
              });
              
              return {
                id: `event-${index}`,
                fuelLevel: 75, // Default fuel level
                timestamp: event.timestamp,
                vehicleId: busId,
                sensorId: details.sensor?.id || 'unknown',
                location: event.location || 'Unknown',
                fuelChange: fuelChange,
                eventType: eventType, // This should be THEFT, REFUEL, or DROP
                type: eventType, // Also set the type field for compatibility
                createdAt: event.timestamp,
                updatedAt: event.timestamp,
              };
            });
          } else {
            // Add event markers to existing fuel data
            const eventMarkers = busEvents.map((event, index) => {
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
              } else if ((eventType === 'THEFT' ) && fuelChange < 0) {
                fuelLevel = Math.max(0, 75 + fuelChange); // Theft/drop decreases fuel level
              }
              
              return {
                id: `event-marker-${index}`,
                fuelLevel: fuelLevel, // Use calculated fuel level
                timestamp: event.timestamp,
                vehicleId: busId,
                sensorId: details.sensor?.id || 'unknown',
                location: event.location || 'Unknown',
                fuelChange: fuelChange,
                eventType: eventType, // This should be THEFT, REFUEL, or DROP
                type: eventType, // Also set the type field for compatibility
                createdAt: event.timestamp,
                updatedAt: event.timestamp,
              };
            });
            
            // Merge fuel data with event markers
            fuelData = [...fuelData, ...eventMarkers];
          }
          
          console.log("✅ Added event markers:", busEvents.length);
          console.log("✅ Final fuel data with events:", fuelData);
        }

        // Add test event markers if no events were found (for debugging)
        if (fuelData.length === 0) {
          console.log("🧪 Adding test event markers for debugging...");
          const now = new Date();
          const testEvents = [
            {
              id: 'test-theft',
              fuelLevel: 50, // Lower fuel level after theft
              timestamp: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
              eventType: 'THEFT',
              type: 'THEFT',
              fuelChange: -20,
              description: 'Test theft event'
            },
            {
              id: 'test-refuel',
              fuelLevel: 90, // Higher fuel level after refuel
              timestamp: new Date(now.getTime() - 1 * 60 * 60 * 1000).toISOString(), // 1 hour ago
              eventType: 'REFUEL',
              type: 'REFUEL',
              fuelChange: 40,
              description: 'Test refuel event'
            }
          ];
          fuelData = testEvents;
          console.log("🧪 Test events added:", testEvents);
        }

        setFuelData(fuelData);
        setFuelStats(fuelStats);
        setEvents(busEvents); // Set filtered events for the chart to display markers
        
        // Find the bus in topBuses to get the registration number for display
        const bus = topBuses.find(b => b.busId === busId);
        if (bus) {
          setSelectedBus(bus.registrationNo);
        }
      } catch (err) {
        console.error("Bus detail fetch error:", err);
        setFuelData([]);
        setEvents([]);
        setFuelStats(null);
        setError("Failed to load bus details.");
      } finally {
        setLoading(false);
      }
    },
    [topBuses]
  );

  // --- Fetch dashboard buses on mount ---
  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        setLoading(true);
        console.log("🔄 Starting to fetch dashboard data...");
        
        const vehiclesRes = await apiService.getAllVehicles();
        console.log("📡 API Response received:", vehiclesRes);
        
        const vehicles = vehiclesRes.data;
        console.log("🚌 Vehicles data:", vehicles);

        const toDate = new Date();
        const fromDate = new Date(toDate.getTime() - 24 * 60 * 60 * 1000);

        const enriched: BusCard[] = await Promise.all(
          vehicles.map(async (vehicle) => {
            try {
              console.log(`🔍 Fetching details for vehicle: ${vehicle.id}`);
              const detailsRes = await apiService.getVehicleDetails(
                vehicle.id,
                ["readings", "alerts", "sensor"],
                fromDate.toISOString(),
                toDate.toISOString()
              );
              
              const details = detailsRes.data;
              const readings: FuelReading[] = details.sensor?.readings || details.readings || [];
              const latestFuel = readings.length > 0 ? Number(readings[readings.length - 1]?.fuelLevel) || 0 : 0;
              const isSensorActive = details.sensor?.isActive !== false;

              return {
                busId: vehicle.id,
                registrationNo: vehicle.registrationNo,
                driverName: vehicle.driver || details.driver?.name || "Unknown",
                routeName: vehicle.route || details.route?.name || "Unknown",
                fuelLevel: latestFuel,
                status: isSensorActive ? "normal" : "offline",
              };
            } catch (vehicleError) {
              console.error(`❌ Error fetching details for vehicle ${vehicle.id}:`, vehicleError);
              return {
                busId: vehicle.id,
                registrationNo: vehicle.registrationNo,
                driverName: vehicle.driver || "Unknown",
                routeName: vehicle.route || "Unknown",
                fuelLevel: 0,
                status: "offline",
              };
            }
          })
        );

        console.log("✅ Enriched bus data:", enriched);
        setTopBuses(enriched);
        setTotalBuses(vehicles.length);

        if (enriched.length > 0 && !selectedBus) {
          const firstBus = enriched[0];
          setSelectedBusId(firstBus.busId); // Set the vehicle ID
          setSelectedBus(firstBus.registrationNo); // Set the registration number for display
        }
      } catch (error: any) {
        console.error("❌ Dashboard fetch error details:", error);
        console.error("❌ Error response:", error.response);
        console.error("❌ Error status:", error.response?.status);
        console.error("❌ Error data:", error.response?.data);
        setError(`Failed to load dashboard data: ${error.message || 'Unknown error'}`);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []); // Remove selectedBus dependency to prevent infinite loop

  // --- Build date range (and validate) ---
  const range = useMemo(() => {
    if (timeRange === "custom") {
      return {
        startDate: customStart ? new Date(customStart) : undefined,
        endDate: customEnd ? new Date(customEnd) : undefined,
      };
    }
    return getDateRange(timeRange);
  }, [timeRange, customStart, customEnd]);

  // --- Fetch selected bus details when range changes ---
  useEffect(() => {
    if (
      !selectedBusId || // Use selectedBusId instead of selectedBus
      !range?.startDate ||
      !range?.endDate ||
      isNaN(range.startDate.getTime()) ||
      isNaN(range.endDate.getTime())
    ) {
      setFuelData([]);
      setEvents([]);
      setFuelStats(null);
      return;
    }

    fetchBusDetails(selectedBusId, range); // Use selectedBusId
  }, [selectedBusId, range, fetchBusDetails]);

  // --- Fetch theft events for current window (to highlight cards) ---
  useEffect(() => {
    const fetchThefts = async () => {
      try {
        const range = getDateRange(timeRange);
        if (!range?.startDate || !range?.endDate) return;

        const fromDate = range.startDate.toISOString();
        const toDate = range.endDate.toISOString();

        const res = await apiService.getHistoryByType(
          ["THEFT"],
          fromDate,
          toDate
        );

        // Process theft events to highlight bus cards
        const theftEvents = res.data || [];
        setTopBuses(prev => 
          prev.map(bus => ({
            ...bus,
            hasTheft: theftEvents.some((event: any) => event.bus?.id === bus.busId)
          }))
        );
      } catch (error) {
        console.error("Failed to fetch theft events", error);
        // Don't block the dashboard loading, just log the error
      }
    };

    fetchThefts();
  }, [timeRange, customStart, customEnd]);

  // When a card is clicked, set the bus and scroll to the chart
  const handleBusCardClick = (busId: string) => {
    // Find the bus to get the registration number
    const bus = topBuses.find(b => b.busId === busId);
    if (bus) {
      setSelectedBusId(busId); // Set the vehicle ID for API calls
      setSelectedBus(bus.registrationNo); // Set the registration number for display
      
      // Fetch bus details using the vehicle ID
      const range = getDateRange(timeRange);
      if (range?.startDate && range?.endDate) {
        fetchBusDetails(busId, range);
      }
      
      // Scroll to chart
      requestAnimationFrame(() => {
        chartRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  // Also scroll if selectedBus changes in other ways
  useEffect(() => {
    if (selectedBus && chartRef.current) {
      chartRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selectedBus]);

  if (loading && topBuses.length === 0) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin h-12 w-12 border-t-2 border-b-2 border-blue-500 rounded-full"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 px-6 py-8 max-w-7xl mx-auto text-gray-800 dark:text-gray-100">
      <div className="text-center py-10 bg-white dark:bg-gray-800 rounded-xl shadow-lg space-y-6">
        <p className="text-xl font-medium">
          Welcome to{" "}
          <span className="font-signord font-semibold text-blue-600 dark:text-blue-300">
            FuelSafe
          </span>{" "}
          — your centralized platform to monitor fuel usage, detect theft, and
          track refueling activities.
        </p>
        <div className="flex justify-center gap-3 flex-wrap">
          <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-4 py-2 rounded-full text-sm font-medium">
            🔍 Real-time Monitoring
          </span>
          <span className="bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-100 px-4 py-2 rounded-full text-sm font-medium">
            ⚠️ Anomaly Detection
          </span>
          <span className="bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-100 px-4 py-2 rounded-full text-sm font-medium">
            ✅ {totalBuses} Buses Monitored
          </span>
        </div>
      </div>

      <ApiTester />

      <DashboardTimeFilter
        range={timeRange}
        customStart={customStart}
        customEnd={customEnd}
        onRangeChange={setTimeRange}
        onCustomDateChange={(start, end) => {
          setCustomStart(start);
          setCustomEnd(end);
        }}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-blue-600 text-white p-6 rounded-lg shadow flex flex-col">
          <BusFront className="w-8 h-8 mb-2" />
          <h4 className="text-sm">Total Buses</h4>
          <p className="text-2xl font-bold">
            <CountUp end={totalBuses} duration={1} />
          </p>
        </div>

        <StatCards
          title="Ongoing Alerts"
          icon="alert"
          color="from-red-500 to-red-700"
          apiPath="/history"
          timeRange={timeRange}
          customStart={customStart}
          customEnd={customEnd}
        />
        <StatCards
          title="Fuel Theft Events"
          icon="fuel"
          color="from-yellow-500 to-yellow-700"
          apiPath="/history?type=THEFT"
          timeRange={timeRange}
          customStart={customStart}
          customEnd={customEnd}
        />
        <StatCards
          title="Refueling Events"
          icon="refuel"
          color="from-green-500 to-green-700"
          apiPath="/history?type=REFUEL"
          timeRange={timeRange}
          customStart={customStart}
          customEnd={customEnd}
        />
      </div>

      <h3 className="text-xl font-semibold mt-10">🚌 Monitored Buses</h3>
      <div className="flex flex-wrap gap-6 justify-center">
        {topBuses.map((bus) => (
          <MonitoredBusCard
            key={bus.busId}
            className="w-full sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] max-w-md" 
            busId={bus.busId}
            regNumber={bus.registrationNo}
            driver={bus.driverName}
            route={bus.routeName}
            fuelLevel={bus.fuelLevel}
            status={bus.status}
            hasTheft={bus.hasTheft}
            imageUrl={busImage}
            onClick={() => handleBusCardClick(bus.busId)}
            selected={selectedBus === bus.registrationNo}
          />
        ))}
      </div>

      {selectedBus && (
        <div className="mt-10 space-y-6" ref={chartRef}>
          <DataDebugger 
            fuelData={fuelData}
            fuelStats={fuelStats}
            busDetails={null}
            selectedBus={selectedBus}
          />
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow">
            <h4 className="font-semibold text-lg mb-3">
              Fuel Level – {topBuses.find((b) => b.busId === selectedBusId)?.registrationNo || selectedBus}
            </h4>
            <FuelChart
              fuelData={Array.isArray(fuelData) ? fuelData : []}
              busId={selectedBusId || selectedBus}
              theftTotalOverride={fuelStats?.totalFuelStolen}   
            />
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
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
