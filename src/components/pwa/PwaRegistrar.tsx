"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WifiOff } from "lucide-react";

export function PwaRegistrar() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    setOffline(!navigator.onLine);
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore SW registration errors on restricted origins.
      });
    }

    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-2 bg-[#1D1D1F] px-4 py-2 text-xs font-semibold text-white dark:bg-[#23232B]"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Modo offline detectado.</span>
      <Link
        href="/offline"
        prefetch={true}
        className="vitrip-press rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white hover:bg-white/25"
      >
        Abrir Carteira Offline
      </Link>
    </div>
  );
}
