"use client";

import { useEffect } from "react";
import {
  OFFLINE_WALLET_STORAGE_KEY,
  type TripWithDetails,
} from "@/domain/trip";

export const OFFLINE_WALLET_SYNCED_AT_KEY = "vitrip:offline-wallet-synced-at";

export function useOfflineWalletSync(trip: TripWithDetails) {
  useEffect(() => {
    try {
      window.localStorage.setItem(
        OFFLINE_WALLET_STORAGE_KEY,
        JSON.stringify(trip)
      );
      window.localStorage.setItem(
        OFFLINE_WALLET_SYNCED_AT_KEY,
        new Date().toISOString()
      );
    } catch {
      // Ignore storage quota errors in restricted browsing modes.
    }
  }, [trip]);
}
