// src/components/StatCards.tsx
import React, { useEffect, useState } from "react";
import { getDateRange } from "../utils/dateRangeFromTimeOption";
import { apiService } from "../services/api";
import { AlertCircle, Fuel, RefreshCcw } from "lucide-react";
import CountUp from "react-countup";

interface Props {
  title: string;
  icon: "alert" | "fuel" | "refuel";
  color: string;       // e.g. "from-red-500 to-red-700"
  apiPath: string;     // e.g. "/history?type=THEFT" or "/history?type=THEFT,DROP"
  timeRange: string;   // "today" | "yesterday" | "week" | "month" | "custom"
  customStart: string; // "YYYY-MM-DD"
  customEnd: string;   // "YYYY-MM-DD"
}

const getIcon = (name: string) => {
  const baseClass = "w-8 h-8 text-white min-w-8";
  switch (name) {
    case "alert":
      return <AlertCircle className={baseClass} />;
    case "fuel":
      return <Fuel className={baseClass} />;
    case "refuel":
      return <RefreshCcw className={baseClass} />;
    default:
      return null;
  }
};

const StatCards: React.FC<Props> = ({
  title,
  icon,
  color,
  apiPath,
  timeRange,
  customStart,
  customEnd,
}) => {
  const [count, setCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchCount = async () => {
      // 1) Resolve date range
      let startDate: Date | undefined;
      let endDate: Date | undefined;

      if (timeRange === "custom") {
        if (!customStart || !customEnd) {
          setCount(null);
          return;
        }
        startDate = new Date(customStart);
        endDate = new Date(customEnd);
      } else {
        const rangeObj = getDateRange(timeRange);
        startDate = rangeObj?.startDate;
        endDate = rangeObj?.endDate;
      }

      setLoading(true);
      setError(null);

      try {
        // 2) Parse apiPath and determine which API service method to use
        let data: any[] = [];
        
        if (apiPath.includes("/history")) {
          // Handle history endpoints
          if (apiPath.includes("type=")) {
            const typeMatch = apiPath.match(/type=([^&]+)/);
            if (typeMatch) {
              const types = typeMatch[1].split(',').map(t => t.trim());
              const response = await apiService.getHistoryByType(
                types,
                startDate?.toISOString(),
                endDate?.toISOString()
              );
              data = response.data || [];
            }
          } else {
            const response = await apiService.getAllHistory();
            data = response.data || [];
          }
        } else if (apiPath.includes("/sensor")) {
          // Handle sensor endpoints - extract data from nested response
          const response = await apiService.getAllSensorStatus();
          data = response.data?.data || [];
        } else if (apiPath.includes("/vehicles")) {
          // Handle vehicle endpoints
          const response = await apiService.getAllVehicles();
          data = response.data || [];
        }

        if (cancelled) return;

        // 3) Set count based on data length
        setCount(data.length);
      } catch (err) {
        if (cancelled) return;
        console.error("Error fetching count:", err);
        setError("Failed to fetch data");
        setCount(null);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchCount();

    return () => {
      cancelled = true;
    };
  }, [apiPath, timeRange, customStart, customEnd]);

  if (loading) {
    return (
      <div className={`bg-gradient-to-r ${color} rounded-xl p-6 shadow-lg`}>
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h3 className="text-white font-semibold text-lg">{title}</h3>
            <div className="text-white text-3xl font-bold">
              <div className="animate-pulse bg-white/20 h-8 w-16 rounded"></div>
            </div>
          </div>
          {getIcon(icon)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bg-gradient-to-r ${color} rounded-xl p-6 shadow-lg`}>
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h3 className="text-white font-semibold text-lg">{title}</h3>
            <div className="text-white text-sm opacity-80">{error}</div>
          </div>
          {getIcon(icon)}
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-gradient-to-r ${color} rounded-xl p-6 shadow-lg`}>
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h3 className="text-white font-semibold text-lg">{title}</h3>
          <div className="text-white text-3xl font-bold">
            <CountUp end={count || 0} duration={1} />
          </div>
        </div>
        {getIcon(icon)}
      </div>
    </div>
  );
};

export default StatCards;
