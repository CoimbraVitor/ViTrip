"use client";

import { useEffect } from "react";
import {
  OFFLINE_WALLET_STORAGE_KEY,
  type TripWithDetails,
} from "@/domain/trip";

export function useOfflineWalletSync(trip: TripWithDetails) {
  useEffect(() => {
    try {
      window.localStorage.setItem(
        OFFLINE_WALLET_STORAGE_KEY,
        JSON.stringify(trip)
      );
    } catch {
      // Ignore storage quota errors in restricted browsing modes.
    }
  }, [trip]);
}
