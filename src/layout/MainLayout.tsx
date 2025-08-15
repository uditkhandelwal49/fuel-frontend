// src/layouts/MainLayout.tsx
import React from "react";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";

const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div
      className="flex min-h-screen text-gray-900 dark:text-gray-100 transition-colors duration-300
                 bg-gradient-to-b from-[#e0f2fe] to-[#f0f9ff] dark:from-gray-900 dark:to-gray-800"
    >
      <Sidebar />

      <div className="flex-1 transition-all duration-300 ml-64">
        <Navbar />
        <main className="p-6">{children}</main>
      </div>
    </div>
  );
};

export default MainLayout;
