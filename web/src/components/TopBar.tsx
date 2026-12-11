"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  Check,
  Cpu,
  Link2,
  PowerOff,
  RefreshCw,
  Waves,
  Wifi,
  WifiOff,
} from "lucide-react";
import { ENGINE_META, type HealthResponse } from "@/lib/types";
import { normalizeBaseUrl } from "@/lib/api";

interface TopBarProps {
  apiUrl: string;
  onSaveApiUrl: (url: string) => void;
  health: HealthResponse | null;
  isOnline: boolean;
  isChecking: boolean;
  onRefreshHealth: () => void;
  onUnloadEngine: () => Promise<void>;
}

export function TopBar({
  apiUrl,
  onSaveApiUrl,
  health,
  isOnline,
  isChecking,
  onRefreshHealth,
  onUnloadEngine,
}: TopBarProps) {
  const [draftUrl, setDraftUrl] = useState(apiUrl);
  const [savedFlash, setSavedFlash] = useState(false);
  const [unloading, setUnloading] = useState(false);

  useEffect(() => {
    setDraftUrl(apiUrl);
  }, [apiUrl]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeBaseUrl(draftUrl);
    setDraftUrl(cleaned);
    onSaveApiUrl(cleaned);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleUnload = async () => {
    setUnloading(true);
    try {
      await onUnloadEngine();
    } finally {
      setUnloading(false);
    }
  };

  const loadedEngineLabel = health?.loaded_engine
    ? ENGINE_META[health.loaded_engine]?.shortName ?? health.loaded_engine
    : "VRAM Livre";

  const vramText = health?.gpu
    ? `${health.gpu.vram_used_gb.toFixed(1)} / ${health.gpu.vram_total_gb.toFixed(1)} GB`
    : null;

  return (
    <header className="sticky top-0 z-30 border-b border-surface-700/80 bg-surface-950/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Brand */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 shadow-lg shadow-indigo-500/20">
              <Waves className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-white">
                  EstúdioVoz Dual
                </h1>
                <span className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-indigo-300">
                  GPU T4 FREE
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                F5-TTS PT-BR &amp; Fish Speech 1.5 · Áudios Longos 30–40 min
              </p>
            </div>
          </div>

          {/* Mobile compact status pill */}
          <div className="flex items-center gap-1.5 lg:hidden">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                isOnline
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? "Online" : "Offline"}
            </span>
          </div>
        </div>

        {/* Tunnel URL Form */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 items-center gap-2 lg:max-w-xl"
        >
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="url"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="Cole a URL do Cloudflare Tunnel (https://xxxx.trycloudflare.com)"
              aria-label="URL pública da API no Google Colab"
              className="w-full rounded-lg border border-surface-700 bg-surface-900 py-2 pl-9 pr-3 font-mono text-xs text-zinc-100 placeholder-zinc-500 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 active:scale-[0.98]"
          >
            {savedFlash ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Salvo
              </>
            ) : (
              "Conectar"
            )}
          </button>
          <button
            type="button"
            onClick={onRefreshHealth}
            disabled={isChecking || !apiUrl}
            title="Verificar status da API e VRAM"
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-surface-700 bg-surface-900 p-2 text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-100 disabled:opacity-40"
          >
            <RefreshCw className={`h-4 w-4 ${isChecking ? "animate-spin text-indigo-400" : ""}`} />
          </button>
        </form>

        {/* Status & VRAM Badge */}
        <div className="hidden items-center gap-2 lg:flex">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
              isOnline
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isOnline ? "animate-pulse bg-emerald-400" : "bg-rose-400"
              }`}
            />
            {isOnline ? "Online" : "Offline"}
          </div>

          <div
            className="inline-flex items-center gap-2 rounded-full border border-surface-700 bg-surface-900 px-3 py-1.5 text-xs"
            title={
              health?.gpu
                ? `${health.gpu.name} · VRAM ${vramText}`
                : "Motor atualmente carregado na GPU"
            }
          >
            <Cpu
              className={`h-3.5 w-3.5 ${
                health?.loaded_engine ? "text-indigo-400" : "text-zinc-500"
              }`}
            />
            <span className="text-zinc-400">VRAM:</span>
            <span
              className={`font-medium ${
                health?.loaded_engine === "f5_ptbr"
                  ? "text-indigo-300"
                  : health?.loaded_engine === "fish_15"
                    ? "text-fuchsia-300"
                    : "text-zinc-300"
              }`}
            >
              {isOnline ? loadedEngineLabel : "—"}
            </span>
            {isOnline && vramText && (
              <span className="border-l border-surface-700 pl-2 font-mono text-[11px] text-zinc-400">
                {vramText}
              </span>
            )}
            {isOnline &&
              health?.loaded_engine &&
              health.engine_status !== "generating" &&
              health.engine_status !== "loading" && (
                <button
                  type="button"
                  onClick={handleUnload}
                  disabled={unloading}
                  title="Descarregar motor atual e liberar VRAM"
                  className="ml-0.5 rounded p-0.5 text-zinc-400 transition hover:bg-surface-800 hover:text-rose-300 disabled:opacity-40"
                >
                  <PowerOff className="h-3.5 w-3.5" />
                </button>
              )}
          </div>
        </div>
      </div>

      {/* Mobile VRAM sub-bar when online */}
      {isOnline && health && (
        <div className="flex items-center justify-between border-t border-surface-800 bg-surface-900/70 px-4 py-1.5 text-[11px] text-zinc-400 lg:hidden">
          <span className="inline-flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-indigo-400" />
            Motor na VRAM:{" "}
            <strong className="font-medium text-zinc-200">{loadedEngineLabel}</strong>
          </span>
          {vramText && <span className="font-mono text-zinc-400">{vramText}</span>}
        </div>
      )}
    </header>
  );
}
