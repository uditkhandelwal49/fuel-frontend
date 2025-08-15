// src/components/DataDebugger.tsx
import React from 'react';

interface DataDebuggerProps {
  fuelData: any[];
  fuelStats: any;
  busDetails: any;
  selectedBus: string | null;
}

const DataDebugger: React.FC<DataDebuggerProps> = ({ 
  fuelData, 
  fuelStats, 
  busDetails, 
  selectedBus 
}) => {
  if (!selectedBus) return null;

  return (
    <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 mb-4">
      <h4 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-2">
        🔍 Data Debug Info
      </h4>
      <div className="text-sm text-yellow-700 dark:text-yellow-300 space-y-1">
        <div><strong>Selected Bus:</strong> {selectedBus}</div>
        <div><strong>Fuel Data Points:</strong> {fuelData.length}</div>
        <div><strong>Fuel Stats:</strong> {fuelStats ? 'Loaded' : 'Not loaded'}</div>
        <div><strong>Bus Details:</strong> {busDetails ? 'Loaded' : 'Not loaded'}</div>
        
        {fuelData.length > 0 && (
          <div className="mt-2">
            <strong>Sample Fuel Data:</strong>
            <pre className="text-xs bg-white/50 p-2 rounded mt-1 overflow-auto">
              {JSON.stringify(fuelData.slice(0, 2), null, 2)}
            </pre>
          </div>
        )}
        
        {fuelStats && (
          <div className="mt-2">
            <strong>Fuel Stats:</strong>
            <pre className="text-xs bg-white/50 p-2 rounded mt-1 overflow-auto">
              {JSON.stringify(fuelStats, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

export default DataDebugger;
