// components/Busevent.tsx
import React, { useState, useEffect } from "react";
import { format } from "date-fns";
import { apiService, type HistoryRecord } from "../services/api";
import BusSelector from "../components/BusSelector";

// Backend alert type: see /alerts endpoint
// Example alert object:
// {
//   id: string,
//   vehicleId: string, // bus id
//   type: "THEFT" | "REFUEL" | "DROP" | ...,
//   timestamp: string,
//   location?: { lat: number, lng: number },
//   fuelChange?: number,
//   severity?: "high" | "medium" | "low",
//   description?: string,
//   registrationNo?: string
// }

type Alert = HistoryRecord & {
  registrationNo?: string;
};

const getSeverityColor = (severity?: string) => {
  switch (severity?.toLowerCase()) {
    case "high":
      return "text-red-600 bg-red-100 dark:bg-red-900/20 dark:text-red-400";
    case "medium":
      return "text-yellow-600 bg-yellow-100 dark:bg-yellow-900/20 dark:text-yellow-400";
    case "low":
      return "text-blue-600 bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400";
    default:
      return "text-gray-600 bg-gray-100 dark:bg-gray-700 dark:text-gray-300";
  }
};

const EVENT_TYPE_LABELS: Record<string, string> = {
  THEFT: "Theft",
  REFUEL: "Refuel",
  DROP: "Drop",
};

const BusEvents: React.FC = () => {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [search, setSearch] = useState("");
  const [selectedBus, setSelectedBus] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  useEffect(() => {
    const fetchAlerts = async () => {
      try {
        // Use API service instead of direct axios call
        const res = await apiService.getAllAlerts();
        setAlerts(res.data || []);
      } catch (err) {
        console.error("Failed to fetch alerts:", err);
      }
    };

    fetchAlerts();
  }, []);

  // Filtering: match by registrationNo (if available) or vehicleId
  const filteredAlerts = alerts.filter((alert) => {
    const busMatch =
      selectedBus === null ||
      (alert.registrationNo
        ? alert.registrationNo.toLowerCase().includes(selectedBus.toLowerCase())
        : alert.vehicleId?.toLowerCase().includes(selectedBus.toLowerCase()));
    const typeMatch =
      typeFilter === "" ||
      alert.type.toUpperCase() === typeFilter.toUpperCase();
    return busMatch && typeMatch;
  });

  const pageCount = Math.ceil(filteredAlerts.length / itemsPerPage);
  const paginatedAlerts = filteredAlerts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="px-6 py-8 max-w-6xl mx-auto space-y-10 text-gray-800 dark:text-gray-100">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
          Bus Events & Alerts
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-300">
          Monitor fuel theft events, refueling activities, and system alerts
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column - Bus Selection & Filters */}
        <div className="lg:col-span-1 space-y-6">
          <BusSelector
            search={search}
            setSearch={setSearch}
            selectedBus={selectedBus}
            setSelectedBus={setSelectedBus}
          />

          {/* Event Type Filter */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow border border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">
              Event Type
            </h3>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
            >
              <option value="">All Events</option>
              <option value="THEFT">Fuel Theft</option>
              <option value="REFUEL">Refueling</option>
              <option value="DROP">Fuel Drop</option>
            </select>
          </div>

          {/* Summary Stats */}
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow border border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">
              Summary
            </h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-300">Total Events:</span>
                <span className="font-semibold">{filteredAlerts.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-300">Theft Events:</span>
                <span className="font-semibold text-red-600">
                  {filteredAlerts.filter(a => a.type === 'THEFT').length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-300">Refuel Events:</span>
                <span className="font-semibold text-green-600">
                  {filteredAlerts.filter(a => a.type === 'REFUEL').length}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column - Events List */}
        <div className="lg:col-span-2">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow border border-gray-200 dark:border-gray-700">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200">
                Recent Events
              </h2>
            </div>

            {paginatedAlerts.length === 0 ? (
              <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                {filteredAlerts.length === 0 ? "No events found" : "No events on this page"}
              </div>
            ) : (
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {paginatedAlerts.map((alert) => (
                  <div key={alert.id} className="p-6 hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span
                            className={`px-3 py-1 rounded-full text-sm font-medium ${getSeverityColor()}`}
                          >
                            {EVENT_TYPE_LABELS[alert.type] || alert.type}
                          </span>
                          <span className="text-sm text-gray-500 dark:text-gray-400">
                            {format(new Date(alert.timestamp), "MMM dd, yyyy 'at' HH:mm")}
                          </span>
                        </div>
                        
                        <p className="text-gray-800 dark:text-gray-200 mb-2">
                          {alert.description || "No description available"}
                        </p>
                        
                        {alert.fuelChange && (
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Fuel Change: {alert.fuelChange > 0 ? '+' : ''}{alert.fuelChange}L
                          </p>
                        )}
                        
                        {alert.registrationNo && (
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Bus: {alert.registrationNo}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pagination */}
            {pageCount > 1 && (
              <div className="p-6 border-t border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="px-4 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                  >
                    Previous
                  </button>
                  
                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    Page {currentPage} of {pageCount}
                  </span>
                  
                  <button
                    onClick={() => setCurrentPage(Math.min(pageCount, currentPage + 1))}
                    disabled={currentPage === pageCount}
                    className="px-4 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BusEvents;

