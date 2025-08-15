// components/BusSelector.tsx
import React, { useEffect, useState } from "react";
import { apiService } from "../services/api";

interface Bus {
  id: string;
  registrationNo: string;
  [key: string]: any; // allow extra fields
}

interface Props {
  search: string;
  setSearch: (value: string) => void;
  selectedBus: string | null;
  setSelectedBus: (value: string | null) => void;
}

const BusSelector: React.FC<Props> = ({
  search,
  setSearch,
  selectedBus,
  setSelectedBus,
}) => {
  const [busList, setBusList] = useState<Bus[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    const fetchBuses = async () => {
      try {
        // Use API service instead of direct axios call
        const res = await apiService.getAllVehicles();
        const buses = res.data || [];
        setBusList(buses);
      } catch (err) {
        console.error("Error fetching buses:", err);
      }
    };

    fetchBuses();
  }, []);

  // Filter by registrationNo (case-insensitive)
  const filtered =
    search.length === 0
      ? []
      : busList.filter((bus) =>
          bus.registrationNo
            .toLowerCase()
            .includes(search.toLowerCase())
        );

  return (
    <section className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow border border-gray-200 dark:border-gray-700 space-y-4">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200">
        Select Bus
      </h3>
      
      <div className="relative">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          placeholder="Enter bus registration number..."
          className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
        />
        
        {showSuggestions && filtered.length > 0 && (
          <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {filtered.map((bus) => (
              <button
                key={bus.id}
                onClick={() => {
                  setSelectedBus(bus.registrationNo);
                  setSearch(bus.registrationNo);
                  setShowSuggestions(false);
                }}
                className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-600 focus:bg-gray-100 dark:focus:bg-gray-600 focus:outline-none"
              >
                {bus.registrationNo}
              </button>
            ))}
          </div>
        )}
      </div>
      
      {selectedBus && (
        <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <span className="text-blue-800 dark:text-blue-200 font-medium">
            Selected: {selectedBus}
          </span>
          <button
            onClick={() => {
              setSelectedBus(null);
              setSearch("");
            }}
            className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200"
          >
            Clear
          </button>
        </div>
      )}
    </section>
  );
};

export default BusSelector;
