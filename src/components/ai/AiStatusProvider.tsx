"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type AiConnectionHealth =
  | "active"
  | "quota_exceeded"
  | "invalid_key"
  | "unconfigured"
  | "demo";

export type AiKeySource = "byok" | "server_env" | "mock" | "demo" | "unconfigured";

interface AiStatusContextValue {
  health: AiConnectionHealth;
  keySource: AiKeySource;
  keyLast4: string | null;
  authenticated: boolean;
  sessionCalls: number;
  monthlyCalls: number;
  checking: boolean;
  lastCheckMessage: string | null;
  recordAiOutcome: (outcome: {
    ok: boolean;
    code?: string;
    usedMockAi?: boolean;
  }) => void;
  verifyNow: () => Promise<void>;
  refreshStatus: () => Promise<void>;
}

const AiStatusContext = createContext<AiStatusContextValue | null>(null);

function monthStorageKey(): string {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return `vitrip:ai-usage:${ym}`;
}

export function AiStatusProvider({ children }: { children: React.ReactNode }) {
  const [health, setHealth] = useState<AiConnectionHealth>("demo");
  const [keySource, setKeySource] = useState<AiKeySource>("demo");
  const [keyLast4, setKeyLast4] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionCalls, setSessionCalls] = useState(0);
  const [monthlyCalls, setMonthlyCalls] = useState(0);
  const [checking, setChecking] = useState(false);
  const [lastCheckMessage, setLastCheckMessage] = useState<string | null>(null);
  const verifyLockRef = useRef(false);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/ai-status", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        authenticated?: boolean;
        keySource?: AiKeySource;
        health?: AiConnectionHealth;
        keyLast4?: string | null;
      };
      setAuthenticated(Boolean(json.authenticated));
      if (json.keySource) setKeySource(json.keySource);
      if (json.health) setHealth(json.health);
      setKeyLast4(json.keyLast4 ?? null);
    } catch {
      // keep existing status silently
    }
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(monthStorageKey());
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      if (Number.isFinite(parsed) && parsed >= 0) {
        setMonthlyCalls(parsed);
      }
    } catch {
      // ignore storage errors
    }
    void refreshStatus();
  }, [refreshStatus]);

  const recordAiOutcome = useCallback(
    (outcome: { ok: boolean; code?: string; usedMockAi?: boolean }) => {
      setSessionCalls((c) => c + 1);
      setMonthlyCalls((prev) => {
        const next = prev + 1;
        try {
          window.localStorage.setItem(monthStorageKey(), String(next));
        } catch {
          // ignore
        }
        return next;
      });

      if (outcome.ok) {
        setHealth(outcome.usedMockAi ? "demo" : "active");
        setLastCheckMessage(null);
        return;
      }

      if (outcome.code === "quota_exceeded") {
        setHealth("quota_exceeded");
        setLastCheckMessage("Cota gratuita atingida (429).");
      } else if (outcome.code === "invalid_key") {
        setHealth("invalid_key");
        setLastCheckMessage("Chave da Gemini API inválida.");
      } else if (outcome.code === "missing_key") {
        setHealth("unconfigured");
        setLastCheckMessage("Nenhuma chave configurada.");
      }
    },
    []
  );

  const verifyNow = useCallback(async () => {
    if (verifyLockRef.current) return;
    verifyLockRef.current = true;
    setChecking(true);
    setLastCheckMessage(null);

    try {
      if (!authenticated) {
        await refreshStatus();
        setLastCheckMessage("Modo Demonstração ativo (0 tokens).");
        return;
      }

      const res = await fetch("/api/settings/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        message?: string;
        error?: string;
      };

      if (json.ok) {
        setHealth(keySource === "mock" ? "demo" : "active");
        setLastCheckMessage(json.message ?? "Conexão validada.");
      } else {
        if (json.code === "quota_exceeded") setHealth("quota_exceeded");
        else if (json.code === "invalid_key") setHealth("invalid_key");
        else if (json.code === "missing_key") setHealth("unconfigured");
        setLastCheckMessage(
          json.message ?? json.error ?? "Não foi possível validar agora."
        );
      }
    } catch {
      setLastCheckMessage("Falha de rede ao verificar a chave.");
    } finally {
      setChecking(false);
      verifyLockRef.current = false;
    }
  }, [authenticated, keySource, refreshStatus]);

  const value = useMemo(
    () => ({
      health,
      keySource,
      keyLast4,
      authenticated,
      sessionCalls,
      monthlyCalls,
      checking,
      lastCheckMessage,
      recordAiOutcome,
      verifyNow,
      refreshStatus,
    }),
    [
      health,
      keySource,
      keyLast4,
      authenticated,
      sessionCalls,
      monthlyCalls,
      checking,
      lastCheckMessage,
      recordAiOutcome,
      verifyNow,
      refreshStatus,
    ]
  );

  return (
    <AiStatusContext.Provider value={value}>
      {children}
    </AiStatusContext.Provider>
  );
}

export function useAiStatus(): AiStatusContextValue {
  const ctx = useContext(AiStatusContext);
  if (!ctx) {
    return {
      health: "demo",
      keySource: "demo",
      keyLast4: null,
      authenticated: false,
      sessionCalls: 0,
      monthlyCalls: 0,
      checking: false,
      lastCheckMessage: null,
      recordAiOutcome: () => {},
      verifyNow: async () => {},
      refreshStatus: async () => {},
    };
  }
  return ctx;
}
