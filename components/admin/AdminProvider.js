"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { Toaster, toast as sonner } from "sonner";
import { adminFetch, setCsrf } from "@/lib/api";

const TOAST_ICONS = {
  success: (
    <svg className="aticon aticon--success" viewBox="0 0 32 32" aria-hidden="true">
      <circle className="aticon__ring" cx="16" cy="16" r="15" />
      <path className="aticon__mark" d="M9.5 16.5l4.5 4.5 8.5-9" />
    </svg>
  ),
  error: (
    <svg className="aticon aticon--error" viewBox="0 0 32 32" aria-hidden="true">
      <circle className="aticon__ring" cx="16" cy="16" r="15" />
      <path className="aticon__mark" d="M11 11l10 10M21 11L11 21" />
    </svg>
  ),
};

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

const clearSession = () => setCsrf("");

export default function AdminProvider({ children }) {
  const router = useRouter();
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFetch("/admin/me")
      .then((r) => {
        setAdmin(r.data.admin);
        setCsrf(r.data.csrf_token);
        setLoading(false);
      })
      .catch((err) => {
        if (err?.status === 401) clearSession();
        router.replace("/admin/login");
      });
  }, [router]);

  const toast = useCallback((message, type = "success") => {
    (type === "error" ? sonner.error : sonner.success)(message);
  }, []);

  const onError = useCallback(
    (err) => {
      if (err?.status === 401) {
        clearSession();
        router.replace("/admin/login");
        return;
      }
      toast(err?.message || "Something went wrong", "error");
    },
    [router, toast],
  );

  const logout = useCallback(async () => {
    try {
      await adminFetch("/admin/logout", { method: "POST" });
    } catch {
      toast("Could not log out. You are still signed in. Please try again.", "error");
      return;
    }
    clearSession();
    router.replace("/admin/login");
  }, [router, toast]);

  if (loading || !admin) {
    return (
      <div
        className="auth"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <p>Loading…</p>
      </div>
    );
  }

  return (
    <Ctx.Provider value={{ admin, toast, onError, logout }}>
      {children}
      <Toaster position="top-center" closeButton visibleToasts={4} duration={4000} offset={20} icons={TOAST_ICONS} toastOptions={{ unstyled: true, classNames: { toast: "atoast", success: "atoast--success", error: "atoast--error", title: "atoast__title", icon: "atoast__icon", closeButton: "atoast__close" } }} />
    </Ctx.Provider>
  );
}
