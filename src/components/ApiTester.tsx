// src/components/ApiTester.tsx
import React, { useState } from 'react';
import { apiService } from '../services/api';

interface TestResult {
  success: boolean;
  data?: any;
  error?: string;
}

interface TestResults {
  [key: string]: TestResult;
}

const ApiTester: React.FC = () => {
  const [testResults, setTestResults] = useState<TestResults>({});
  const [loading, setLoading] = useState(false);

  const testEndpoint = async (name: string, testFn: () => Promise<any>) => {
    try {
      setLoading(true);
      console.log(`🧪 Testing ${name}...`);
      const result = await testFn();
      console.log(`✅ ${name} success:`, result);
      setTestResults((prev: TestResults) => ({ ...prev, [name]: { success: true, data: result } }));
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ ${name} failed:`, error);
      setTestResults((prev: TestResults) => ({ ...prev, [name]: { success: false, error: errorMessage } }));
    } finally {
      setLoading(false);
    }
  };

  const runAllTests = async () => {
    setTestResults({});

    // Test health check
    await testEndpoint('Health Check', () => apiService.healthCheck());

    // Test vehicles endpoint
    await testEndpoint('Get All Vehicles', () => apiService.getAllVehicles());

    // Test sensor endpoint
    await testEndpoint('Get All Sensors', () => apiService.getAllSensorStatus());

    // Test history endpoint
    await testEndpoint('Get History', () => apiService.getAllHistory(5, 0, 'desc'));
  };

  return (
    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-4">
      <h4 className="font-semibold text-blue-800 dark:text-blue-200 mb-2">
        🧪 API Endpoint Tester
      </h4>

      <button
        onClick={runAllTests}
        disabled={loading}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50 mb-4"
      >
        {loading ? 'Testing...' : 'Test All Endpoints'}
      </button>

      <div className="space-y-2">
        {Object.entries(testResults).map(([name, result]: [string, any]) => (
          <div key={name} className="text-sm">
            <span className="font-medium">{name}:</span>
            {result.success ? (
              <span className="text-green-600 ml-2">✅ Success</span>
            ) : (
              <span className="text-red-600 ml-2">❌ Failed: {result.error}</span>
            )}
          </div>
        ))}
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer text-blue-600 dark:text-blue-400 font-medium">
          View Raw Results
        </summary>
        <pre className="text-xs bg-white/50 p-2 rounded mt-2 overflow-auto max-h-40">
          {JSON.stringify(testResults, null, 2)}
        </pre>
      </details>
    </div>
  );
};

export default ApiTester;
