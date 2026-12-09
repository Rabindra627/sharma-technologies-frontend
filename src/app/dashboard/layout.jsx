"use client"
// This layout page design for responsive based by Rabindra Sharma on 03.08.2026
import { useState } from "react"
import Sidebar from "@/app/dashboard/Sidebar"
import Navbar from "@/app/dashboard/Navbar"
import { DashboardSettingsProvider } from "@/app/dashboard/DashboardSettingsContext"

export default function AdminLayout({ children }) {

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <DashboardSettingsProvider>
    <div className="flex h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sidebar added on 03.08.2026 */}
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="min-w-0 flex-1 flex flex-col">
        {/* Navbar added on 03.08.2026 */}
        <Navbar
          setCollapsed={setCollapsed}
          collapsed={collapsed}
          setMobileOpen={setMobileOpen}
        />
        {/* Below added main content view on 03.08.2026 */}
        <main className="min-w-0 min-h-0 flex-1 overflow-y-auto p-[10px]">
          {children}
        </main>

      </div>

    </div>
    </DashboardSettingsProvider>
  )
}