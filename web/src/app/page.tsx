"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AudioLines, Mic, Sparkles } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import { VoicesTab } from "@/components/VoicesTab";
import { GeneratorTab } from "@/components/GeneratorTab";
import {
  checkHealth,
  listVoices,
  normalizeBaseUrl,
  STORAGE_API_URL_KEY,
  unloadEngine,
} from "@/lib/api";
import type { HealthResponse, VoiceItem } from "@/lib/types";

type ActiveTab = "generator" | "voices";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("generator");
  const [apiUrl, setApiUrl] = useState<string>("");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const [isChecking, setIsChecking] = useState<boolean>(false);

  const [voices, setVoices] = useState<VoiceItem[]>([]);
  const [isLoadingVoices, setIsLoadingVoices] = useState<boolean>(false);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>("");

  // Load persisted Cloudflare Tunnel URL on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_API_URL_KEY);
    const fallback = process.env.NEXT_PUBLIC_DEFAULT_API_URL ?? "";
    const initial = normalizeBaseUrl(saved || fallback);
    if (initial) {
      setApiUrl(initial);
    }
  }, []);

  const refreshVoices = useCallback(async (urlOverride?: string) => {
    const targetUrl = normalizeBaseUrl(urlOverride ?? apiUrl);
    if (!targetUrl) {
      setVoices([]);
      return;
    }
    setIsLoadingVoices(true);
    try {
      const items = await listVoices(targetUrl);
      setVoices(items);
    } catch {
      // keep previous voices if transient error
    } finally {
      setIsLoadingVoices(false);
    }
  }, [apiUrl]);

  const refreshHealth = useCallback(
    async (urlOverride?: string) => {
      const targetUrl = normalizeBaseUrl(urlOverride ?? apiUrl);
      if (!targetUrl) {
        setIsOnline(false);
        setHealth(null);
        return;
      }
      setIsChecking(true);
      try {
        const data = await checkHealth(targetUrl);
        setHealth(data);
        setIsOnline(true);
      } catch {
        setIsOnline(false);
        setHealth(null);
      } finally {
        setIsChecking(false);
      }
    },
    [apiUrl]
  );

  // Trigger health + voices fetch whenever apiUrl changes
  useEffect(() => {
    if (!apiUrl) {
      setIsOnline(false);
      setHealth(null);
      setVoices([]);
      return;
    }
    void (async () => {
      await refreshHealth(apiUrl);
      await refreshVoices(apiUrl);
    })();
  }, [apiUrl, refreshHealth, refreshVoices]);

  // Periodic health & VRAM heartbeat every 12 seconds
  useEffect(() => {
    if (!apiUrl) return;
    const timer = setInterval(() => {
      void refreshHealth(apiUrl);
    }, 12000);
    return () => clearInterval(timer);
  }, [apiUrl, refreshHealth]);

  const handleSaveApiUrl = (cleaned: string) => {
    setApiUrl(cleaned);
    if (cleaned) {
      localStorage.setItem(STORAGE_API_URL_KEY, cleaned);
    } else {
      localStorage.removeItem(STORAGE_API_URL_KEY);
    }
  };

  const handleUnloadEngine = async () => {
    if (!apiUrl) return;
    await unloadEngine(apiUrl);
    await refreshHealth(apiUrl);
  };

  const handleSelectVoiceForGenerator = (voiceId: string) => {
    setSelectedVoiceId(voiceId);
    setActiveTab("generator");
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-950">
      <TopBar
        apiUrl={apiUrl}
        onSaveApiUrl={handleSaveApiUrl}
        health={health}
        isOnline={isOnline}
        isChecking={isChecking}
        onRefreshHealth={() => void refreshHealth()}
        onUnloadEngine={handleUnloadEngine}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {/* Connection hint banner when no URL set */}
        {!apiUrl && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3.5 text-xs text-indigo-100">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 shrink-0 text-indigo-400" />
              <span>
                Execute o notebook{" "}
                <code className="rounded bg-surface-950/70 px-1.5 py-0.5 font-mono text-indigo-200">
                  Motor_Voz_Dual_Gratis.ipynb
                </code>{" "}
                no Google Colab (GPU T4) e cole a URL{" "}
                <code className="rounded bg-surface-950/70 px-1.5 py-0.5 font-mono text-indigo-200">
                  https://xxxx.trycloudflare.com
                </code>{" "}
                na barra superior.
              </span>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-6 flex items-center gap-2 border-b border-surface-800 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("generator")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "generator"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                : "text-zinc-400 hover:bg-surface-900 hover:text-zinc-100"
            }`}
          >
            <AudioLines className="h-4 w-4" />
            Gerador de Áudio Longo
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("voices")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "voices"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                : "text-zinc-400 hover:bg-surface-900 hover:text-zinc-100"
            }`}
          >
            <Mic className="h-4 w-4" />
            Minhas Vozes
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                activeTab === "voices"
                  ? "bg-white/20 text-white"
                  : "bg-surface-800 text-zinc-400"
              }`}
            >
              {voices.length}
            </span>
          </button>
        </div>

        {/* Active View */}
        {activeTab === "generator" ? (
          <GeneratorTab
            apiUrl={apiUrl}
            isOnline={isOnline}
            health={health}
            voices={voices}
            selectedVoiceId={selectedVoiceId}
            onSelectVoiceId={setSelectedVoiceId}
            onOpenVoicesTab={() => setActiveTab("voices")}
            onRefreshHealth={() => void refreshHealth()}
          />
        ) : (
          <VoicesTab
            apiUrl={apiUrl}
            isOnline={isOnline}
            voices={voices}
            isLoadingVoices={isLoadingVoices}
            onRefreshVoices={() => refreshVoices()}
            onSelectVoiceForGenerator={handleSelectVoiceForGenerator}
          />
        )}
      </main>

      <footer className="border-t border-surface-800/80 py-4 text-center text-xs text-zinc-500">
        EstúdioVoz Dual · Frontend Next.js (Vercel Free) + Backend Dual-Engine GPU T4 (Google
        Colab Free)
      </footer>
    </div>
  );
}
