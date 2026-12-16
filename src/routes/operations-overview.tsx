"use client";

import { useEffect, useState } from "react";
import { BarChart3, Users, Package, Zap, Crown, UserCheck, AlertCircle } from "lucide-react";

type RoleType = "ADMIN" | "MANAGER" | "EMPLOYEE";

const roleConfig: Record<RoleType, { label: string; color: string; icon: React.ReactNode; description: string }> = {
  ADMIN: {
    label: "Admin Dashboard",
    color: "from-purple-600 to-pink-600",
    icon: <Crown className="h-6 w-6" />,
    description: "Organization-wide oversight",
  },
  MANAGER: {
    label: "Manager Dashboard",
    color: "from-blue-600 to-cyan-600",
    icon: <Users className="h-6 w-6" />,
    description: "Team operations & inventory",
  },
  EMPLOYEE: {
    label: "Employee Dashboard",
    color: "from-emerald-600 to-teal-600",
    icon: <UserCheck className="h-6 w-6" />,
    description: "Task-focused workflow",
  },
};

const roles: RoleType[] = ["ADMIN", "MANAGER", "EMPLOYEE"];

interface DashboardMetrics {
  totalInventoryValue: number;
  activeOrders: number;
  pendingTasks: number;
  teamMembers: number;
  lowStockItems: number;
  completionRate: number;
}

function OperationsOverviewPage() {
  const [currentRoleIndex, setCurrentRoleIndex] = useState(0);
  const [metrics, setMetrics] = useState<Record<RoleType, DashboardMetrics>>({
    ADMIN: {
      totalInventoryValue: 1245000,
      activeOrders: 48,
      pendingTasks: 156,
      teamMembers: 24,
      lowStockItems: 7,
      completionRate: 87,
    },
    MANAGER: {
      totalInventoryValue: 385000,
      activeOrders: 12,
      pendingTasks: 34,
      teamMembers: 8,
      lowStockItems: 2,
      completionRate: 92,
    },
    EMPLOYEE: {
      totalInventoryValue: 0,
      activeOrders: 3,
      pendingTasks: 8,
      teamMembers: 1,
      lowStockItems: 0,
      completionRate: 94,
    },
  });

  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setIsTransitioning(true);
      setTimeout(() => {
        setCurrentRoleIndex((prev) => (prev + 1) % roles.length);
        setIsTransitioning(false);
      }, 600);
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const currentRole = roles[currentRoleIndex];
  const currentConfig = roleConfig[currentRole];
  const currentMetrics = metrics[currentRole];

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 overflow-hidden">
      {/* Background effects */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute -top-1/2 -right-1/4 w-96 h-96 rounded-full blur-3xl opacity-20 transition-all duration-1000 bg-gradient-to-br ${currentConfig.color}`} />
        <div className={`absolute -bottom-1/4 -left-1/3 w-96 h-96 rounded-full blur-3xl opacity-15 transition-all duration-1000 bg-gradient-to-br ${currentConfig.color}`} />
      </div>

      <div className="relative h-screen w-full flex flex-col">
        {/* Header */}
        <div className="border-b border-white/10 bg-black/40 backdrop-blur-xl">
          <div className="max-w-7xl mx-auto px-8 py-6 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-2xl bg-gradient-to-br ${currentConfig.color} text-white`}>
                {currentConfig.icon}
              </div>
              <div>
                <h1 className="text-4xl font-bold text-white">{currentConfig.label}</h1>
                <p className="text-sm text-gray-400 mt-1">{currentConfig.description}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-widest text-gray-500">Live Operations</p>
              <p className="text-2xl font-bold text-white mt-1">Real-time Overview</p>
            </div>
          </div>
        </div>

        {/* Main Content - Dashboard Grid */}
        <div className={`flex-1 overflow-auto transition-all duration-600 ${isTransitioning ? "opacity-0" : "opacity-100"}`}>
          <div className="max-w-7xl mx-auto p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Inventory Value Card */}
            <div className="group relative bg-white/5 border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/10">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Total Inventory Value</h3>
                  <Package className="h-5 w-5 text-amber-400" />
                </div>
                <div className="text-4xl font-bold text-white mb-2">
                  {currentMetrics.totalInventoryValue === 0 ? "—" : `KES ${(currentMetrics.totalInventoryValue / 1000).toFixed(0)}K`}
                </div>
                <div className="text-xs text-gray-400">Across all locations</div>
              </div>
            </div>

            {/* Active Orders Card */}
            <div className="group relative bg-white/5 border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/10">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Active Orders</h3>
                  <BarChart3 className="h-5 w-5 text-blue-400" />
                </div>
                <div className="text-4xl font-bold text-white mb-2">{currentMetrics.activeOrders}</div>
                <div className="text-xs text-gray-400">In progress or pending</div>
              </div>
            </div>

            {/* Pending Tasks Card */}
            <div className="group relative bg-white/5 border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/10">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Pending Tasks</h3>
                  <Zap className="h-5 w-5 text-yellow-400" />
                </div>
                <div className="text-4xl font-bold text-white mb-2">{currentMetrics.pendingTasks}</div>
                <div className="text-xs text-gray-400">Awaiting action</div>
              </div>
            </div>

            {/* Team Members Card */}
            <div className="group relative bg-white/5 border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/10">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Team Members</h3>
                  <Users className="h-5 w-5 text-emerald-400" />
                </div>
                <div className="text-4xl font-bold text-white mb-2">{currentMetrics.teamMembers}</div>
                <div className="text-xs text-gray-400">In this view</div>
              </div>
            </div>

            {/* Low Stock Items Card */}
            <div className={`group relative bg-white/5 border rounded-2xl p-8 transition-all duration-300 backdrop-blur-sm hover:bg-white/10 ${
              currentMetrics.lowStockItems > 0 ? "border-red-500/30 hover:border-red-500/50" : "border-white/10 hover:border-white/20"
            }`}>
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Low Stock Items</h3>
                  <AlertCircle className={`h-5 w-5 ${currentMetrics.lowStockItems > 0 ? "text-red-400" : "text-gray-500"}`} />
                </div>
                <div className={`text-4xl font-bold mb-2 ${currentMetrics.lowStockItems > 0 ? "text-red-400" : "text-white"}`}>
                  {currentMetrics.lowStockItems}
                </div>
                <div className="text-xs text-gray-400">Need reordering</div>
              </div>
            </div>

            {/* Completion Rate Card */}
            <div className="group relative bg-white/5 border border-white/10 rounded-2xl p-8 hover:border-white/20 transition-all duration-300 backdrop-blur-sm hover:bg-white/10">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Completion Rate</h3>
                  <UserCheck className="h-5 w-5 text-emerald-400" />
                </div>
                <div className="text-4xl font-bold text-white mb-2">{currentMetrics.completionRate}%</div>
                <div className="w-full bg-white/10 rounded-full h-2 mt-4 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-emerald-400 to-teal-400 h-full transition-all duration-300"
                    style={{ width: `${currentMetrics.completionRate}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer - Role Indicators */}
        <div className="border-t border-white/10 bg-black/40 backdrop-blur-xl">
          <div className="max-w-7xl mx-auto px-8 py-6 flex items-center justify-between">
            <div className="flex gap-3">
              {roles.map((role, idx) => (
                <div
                  key={role}
                  className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-300 ${
                    idx === currentRoleIndex
                      ? `bg-gradient-to-r ${roleConfig[role].color} text-white shadow-lg`
                      : "bg-white/5 text-gray-400 border border-white/10"
                  }`}
                >
                  {roleConfig[role].label}
                </div>
              ))}
            </div>
            <div className="text-sm text-gray-500">
              Auto-rotating every 5 seconds • View {currentRoleIndex + 1} of {roles.length}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/operations-overview")({
  component: OperationsOverviewPage,
});
