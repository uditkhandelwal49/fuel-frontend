import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import {
  FaHome,
  FaChartLine,
  FaExclamationTriangle,
  FaCog,
  FaSun,
  FaMoon,
  FaBars,
} from "react-icons/fa";
import logoFull3 from "../assets/logoFull3.png";
import logoIcon4 from "../assets/logoIcon4.png";

const Sidebar: React.FC = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // Persist collapse preference
  useEffect(() => {
    try {
      localStorage.setItem("sidebar_collapsed", JSON.stringify(isCollapsed));
    } catch {}
  }, [isCollapsed]);

  const links = [
    { to: "/", label: "Dashboard", icon: <FaHome /> },
    { to: "/fuel-theft", label: "Fuel Theft", icon: <FaChartLine /> },
    { to: "/bus-events", label: "Bus Events", icon: <FaExclamationTriangle /> },
    { to: "/settings", label: "Settings", icon: <FaCog /> },
  ];

  return (
    <aside
      aria-label="Main sidebar"
      aria-expanded={!isCollapsed}
      className={`h-screen fixed top-0 left-0 z-30 transition-all duration-300 shadow-lg overflow-hidden
        ${isCollapsed ? "w-16" : "w-64"}
        bg-gradient-to-b from-[#1e3a8a] to-[#2563eb] dark:from-gray-900 dark:to-gray-800
        border-r border-blue-900/50 dark:border-gray-800 flex flex-col
      `}
    >
      {/* Header: Logo + Collapse */}
      <div
        className={`p-4 ${
          isCollapsed
            ? "flex flex-col items-center gap-3"
            : "flex items-center justify-between"
        }`}
      >
        {isCollapsed ? (
          <img src={logoIcon4} alt="FuelSafe" className="h-12 w-auto object-contain" />
        ) : (
          <img src={logoFull3} alt="FuelSafe" className="h-12 w-auto object-contain" />
        )}

        {/* Collapse Toggle */}
        <div className="relative group">
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="text-white hover:text-yellow-300 mt-1 cursor-pointer focus:outline-none focus:ring-2 focus:ring-yellow-300 rounded p-1"
          >
            <FaBars className="text-2xl" />
          </button>
          {isCollapsed && (
            <span className="absolute left-full ml-2 whitespace-nowrap bg-white dark:bg-gray-900 text-black dark:text-white text-xs rounded-md px-2 py-1 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-50">
              Expand
            </span>
          )}
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="mt-6 px-2 space-y-2 flex-1">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }: { isActive: boolean }) =>
              `relative group flex items-center ${
                isCollapsed ? "justify-center" : "gap-4"
              } p-3 rounded-md transition-all duration-200 ${
                isActive
                  ? "bg-white/20 text-white shadow-lg"
                  : "text-white/80 hover:text-white hover:bg-white/10"
              }`}
          >
            <span className="text-lg">{link.icon}</span>
            {!isCollapsed && (
              <span className="text-sm font-medium group-hover:translate-x-1 transition-transform">
                {link.label}
              </span>
            )}
            {isCollapsed && (
              <span className="absolute left-full ml-2 whitespace-nowrap bg-white dark:bg-gray-900 text-black dark:text-white text-xs rounded-md px-2 py-1 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-50">
                {link.label}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Dark Mode Toggle */}
      <div className="px-4 py-4">
        <button
          type="button"
          aria-label="Toggle dark mode"
          onClick={() => setDarkMode(!darkMode)}
          className={`relative group flex items-center ${
            isCollapsed ? "justify-center" : "gap-2"
          } text-white hover:text-yellow-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-yellow-300 rounded p-1`}
        >
          {darkMode ? <FaSun className="text-lg" /> : <FaMoon className="text-lg" />}
          {!isCollapsed && <span className="text-sm">{darkMode ? "Light Mode" : "Dark Mode"}</span>}
          {isCollapsed && (
            <span className="absolute left-full ml-2 whitespace-nowrap bg-white dark:bg-gray-900 text-black dark:text-white text-xs rounded-md px-2 py-1 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-50">
              {darkMode ? "Light Mode" : "Dark Mode"}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
