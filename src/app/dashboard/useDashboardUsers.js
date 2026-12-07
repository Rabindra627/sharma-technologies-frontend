"use client";

import { useEffect, useState } from "react";
import { useDashboardAccess } from "@/app/dashboard/DashboardSettingsContext";

export default function useDashboardUsers() {
  const { isAdmin } = useDashboardAccess();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();

    async function loadUsers() {
      try {
        const response = await fetch("/api/auth/users", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok || !Array.isArray(result)) {
          throw new Error(result.message || "Unable to load users for assignment.");
        }
        setUsers(result.filter((user) => user.active !== false));
        setError("");
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          console.error("Failed to load dashboard user directory:", loadError);
          setError(loadError.message || "Unable to load users for assignment.");
        }
      }
    }

    loadUsers();
    return () => controller.abort();
  }, [isAdmin]);

  return { users, error };
}
