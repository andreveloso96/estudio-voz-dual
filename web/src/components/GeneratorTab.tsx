"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FileText,
  Gauge,
  Globe,
  History,
  Info,
  Loader2,
  PauseCircle,
  Play,
  Sliders,
  Sparkles,
  StopCircle,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  cancelJob,
  formatDuration,
  getDownloadUrl,
  getJobStatus,
  getVoiceSampleUrl,
  listJobs,
  startGeneration,
  STORAGE_ACTIVE_JOB_KEY,
} from "@/lib/api";
import {
  ENGINE_META,
  getEngineShortName,
  LANGUAGE_OPTIONS,
  type EngineId,
  type HealthResponse,
  type JobInfo,
  type LanguageCode,
  type VoiceItem,
} from "@/lib/types";

interface GeneratorTabProps {
  apiUrl: string;
  isOnline: boolean;
  health: HealthResponse | null;
  voices: VoiceItem[];
  selectedVoiceId: string;
  onSelectVoiceId: (id: string) => void;
  onOpenVoicesTab: () => void;
  onRefreshHealth: () => void;
}

const SAMPLE_SCRIPT = `Bem-vindo ao EstúdioVoz Dual, sua plataforma própria para geração de narrações longas com clonagem de voz de alta fidelidade.

Este roteiro de demonstração testa a divisão inteligente por parágrafos e sentenças, mantendo pausas naturais entre cada frase e uma respiração confortável na mudança de parágrafo.

Ao final da geração, todos os blocos são costurados automaticamente e normalizados para menos dezesseis LUFS em MP3 de cento e noventa e dois quilobits por segundo, prontos para publicação.`;

export function GeneratorTab({
  apiUrl,
  isOnline,
  health,
  voices,
  selectedVoiceId,
  onSelectVoiceId,
  onOpenVoicesTab,
  onRefreshHealth,
}: GeneratorTabProps) {
  const [engine, setEngine] = useState<EngineId>("chatterbox");
  const [language, setLanguage] = useState<LanguageCode>("pt");
  const [text, setText] = useState("");
  const [speed, setSpeed] = useState(1.0);
  const [paragraphPause, setParagraphPause] = useState(0.6);
  const [exaggeration, setExaggeration] = useState(0.55);
  const [cfgWeight, setCfgWeight] = useState(0.45);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeJob, setActiveJob] = useState<JobInfo | null>(null);
  const [recentJobs, setRecentJobs] = useState<JobInfo[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  // Restore any in-progress job from localStorage on mount / reconnect
  useEffect(() => {
    if (!isOnline || !apiUrl) return;
    const savedJobId = localStorage.getItem(STORAGE_ACTIVE_JOB_KEY);
    if (savedJobId && !activeJob) {
      getJobStatus(apiUrl, savedJobId)
        .then((job) => setActiveJob(job))
        .catch(() => localStorage.removeItem(STORAGE_ACTIVE_JOB_KEY));
    }

    listJobs(apiUrl)
      .then((jobs) => setRecentJobs(jobs))
      .catch(() => {
        /* ignore background history errors */
      });
  }, [isOnline, apiUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-select first voice if none selected
  useEffect(() => {
    if (!selectedVoiceId && voices.length > 0) {
      onSelectVoiceId(voices[0].id);
    }
  }, [voices, selectedVoiceId, onSelectVoiceId]);

  const isJobRunning =
    activeJob !== null &&
    (activeJob.status === "queued" ||
      activeJob.status === "loading_engine" ||
      activeJob.status === "processing" ||
      activeJob.status === "stitching");

  // Poll active job every 2 seconds
  useEffect(() => {
    if (!isOnline || !apiUrl || !activeJob || !isJobRunning) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const updated = await getJobStatus(apiUrl, activeJob.job_id);
        if (cancelled) return;
        setActiveJob(updated);

        if (
          updated.status === "completed" ||
          updated.status === "failed" ||
          updated.status === "cancelled"
        ) {
          localStorage.removeItem(STORAGE_ACTIVE_JOB_KEY);
          onRefreshHealth();
          listJobs(apiUrl)
            .then((jobs) => {
              if (!cancelled) setRecentJobs(jobs);
            })
            .catch(() => undefined);
        }
      } catch {
        // Transient network hiccup on tunnel; keep trying on next 2s tick
      }
    };

    const interval = setInterval(() => {
      void poll();
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isOnline, apiUrl, activeJob, isJobRunning, onRefreshHealth]);

  // Script metrics: words, characters, estimated chunks & audio duration
  const stats = useMemo(() => {
    const trimmed = text.trim();
    const chars = text.length;
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const paragraphs = trimmed ? trimmed.split(/\n\s*\n+/).filter(Boolean).length : 0;
    const estimatedChunks = trimmed ? Math.max(1, Math.ceil(trimmed.length / 270)) : 0;

    // Average narrated speech ~145 words/min at 1.0x + paragraph pauses
    const speechSeconds = words > 0 ? (words / (145 * speed)) * 60 : 0;
    const pauseSeconds = Math.max(0, paragraphs - 1) * paragraphPause;
    const estimatedSeconds = speechSeconds + pauseSeconds;

    return {
      chars,
      words,
      paragraphs,
      estimatedChunks,
      estimatedSeconds,
    };
  }, [text, speed, paragraphPause]);

  const handleGenerate = async () => {
    setErrorMsg(null);
    if (!isOnline || !apiUrl) {
      setErrorMsg("Conecte-se à URL pública do Google Colab na barra superior primeiro.");
      return;
    }
    if (!selectedVoiceId) {
      setErrorMsg("Selecione uma voz cadastrada (ou cadastre uma na aba Minhas Vozes).");
      return;
    }
    if (!text.trim()) {
      setErrorMsg("Cole ou escreva o roteiro antes de iniciar a geração.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await startGeneration(apiUrl, {
        engine,
        language,
        voice_id: selectedVoiceId,
        text: text.trim(),
        speed,
        paragraph_pause: paragraphPause,
        exaggeration,
        cfg_weight: cfgWeight,
      });

      localStorage.setItem(STORAGE_ACTIVE_JOB_KEY, res.job_id);
      const initial = await getJobStatus(apiUrl, res.job_id);
      setActiveJob(initial);
      onRefreshHealth();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Falha ao iniciar geração.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelJob = async () => {
    if (!activeJob || !apiUrl) return;
    setIsCancelling(true);
    try {
      await cancelJob(apiUrl, activeJob.job_id);
      const updated = await getJobStatus(apiUrl, activeJob.job_id);
      setActiveJob(updated);
      localStorage.removeItem(STORAGE_ACTIVE_JOB_KEY);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível cancelar o job.");
    } finally {
      setIsCancelling(false);
    }
  };

  const willSwapVram =
    isOnline && health?.loaded_engine !== null && health?.loaded_engine !== engine;

  const selectedVoice = voices.find((v) => v.id === selectedVoiceId) ?? null;

  return (
    <div className="space-y-6">
      {/* Row 1: Dual-Engine Selector */}
      <section className="rounded-2xl border border-surface-700/80 bg-surface-900/90 p-5 shadow-xl shadow-black/20">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">
              1. Escolha o Motor de IA (Dual-Engine Intercambiável)
            </h2>
          </div>
          {willSwapVram && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
              <Info className="h-3 w-3" />
              Descarregará o motor atual da VRAM automaticamente ao gerar
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(["chatterbox", "xtts_v2"] as EngineId[]).map((id) => {
            const meta = ENGINE_META[id];
            const isSelected = engine === id;
            const isLoadedInVram = isOnline && health?.loaded_engine === id;
            const accentSelected =
              id === "chatterbox"
                ? "border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/20"
                : "border-fuchsia-500 bg-fuchsia-500/10 ring-2 ring-fuchsia-500/20";

            return (
              <button
                key={id}
                type="button"
                disabled={isJobRunning}
                onClick={() => setEngine(id)}
                className={`group relative rounded-xl border p-4 text-left transition disabled:opacity-60 ${
                  isSelected
                    ? accentSelected
                    : "border-surface-700 bg-surface-950/70 hover:border-zinc-600"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">{meta.name}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          id === "chatterbox"
                            ? "bg-indigo-500/20 text-indigo-300"
                            : "bg-fuchsia-500/20 text-fuchsia-300"
                        }`}
                      >
                        {meta.badge}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                      {meta.description}
                    </p>
                  </div>

                  {isLoadedInVram && (
                    <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                      Na VRAM
                    </span>
                  )}
                </div>
                <p className="mt-2.5 font-mono text-[11px] text-zinc-500">{meta.highlight}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Row 2: Voice + Language + Controls */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Script Textarea */}
        <div className="lg:col-span-8">
          <div className="flex h-full flex-col rounded-2xl border border-surface-700/80 bg-surface-900/90 p-5 shadow-xl shadow-black/20">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-400" />
                <h2 className="text-sm font-semibold text-white">
                  2. Roteiro Longo (suporte a 30.000+ caracteres)
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isJobRunning}
                  onClick={() => setText(SAMPLE_SCRIPT)}
                  className="rounded-lg border border-surface-700 bg-surface-950 px-2.5 py-1 text-xs text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-200 disabled:opacity-40"
                >
                  Inserir exemplo
                </button>
                {text.length > 0 && (
                  <button
                    type="button"
                    disabled={isJobRunning}
                    onClick={() => setText("")}
                    className="rounded-lg border border-surface-700 bg-surface-950 px-2.5 py-1 text-xs text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-40"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={isJobRunning}
              placeholder="Cole seu roteiro completo aqui (30.000+ caracteres). Separe parágrafos com uma linha em branco para aplicar a pausa entre parágrafos automaticamente..."
              className="min-h-[340px] w-full flex-1 resize-y rounded-xl border border-surface-700 bg-surface-950 p-4 text-sm leading-relaxed text-zinc-100 placeholder-zinc-500 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
            />

            {/* Live Script Metrics */}
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-surface-800 bg-surface-950/70 px-3 py-2">
                <p className="text-[11px] text-zinc-500">Palavras</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                  {stats.words.toLocaleString("pt-BR")}
                </p>
              </div>
              <div className="rounded-xl border border-surface-800 bg-surface-950/70 px-3 py-2">
                <p className="text-[11px] text-zinc-500">Caracteres</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                  {stats.chars.toLocaleString("pt-BR")}
                </p>
              </div>
              <div className="rounded-xl border border-surface-800 bg-surface-950/70 px-3 py-2">
                <p className="text-[11px] text-zinc-500">Blocos estimados</p>
                <p className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                  ~{stats.estimatedChunks}
                </p>
              </div>
              <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-3 py-2">
                <p className="flex items-center gap-1 text-[11px] text-indigo-300/80">
                  <Clock className="h-3 w-3" /> Tempo estimado
                </p>
                <p className="font-mono text-sm font-semibold tabular-nums text-indigo-200">
                  {stats.words > 0 ? formatDuration(stats.estimatedSeconds) : "0m 00s"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Language, Voice, Speed, Pause, Generate */}
        <div className="flex flex-col gap-5 lg:col-span-4">
          <div className="rounded-2xl border border-surface-700/80 bg-surface-900/90 p-5 shadow-xl shadow-black/20">
            <div className="mb-4 flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-white">3. Voz e Parâmetros</h2>
            </div>

            <div className="space-y-4">
              {/* Language Selector */}
              <div>
                <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-zinc-400" />
                    Idioma do texto
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    PT-BR, ES e EN nativos
                  </span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = language === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        disabled={isJobRunning}
                        onClick={() => setLanguage(opt.code)}
                        className={`rounded-xl border px-2.5 py-2 text-center transition disabled:opacity-50 ${
                          active
                            ? "border-indigo-500 bg-indigo-500/15 text-white"
                            : "border-surface-700 bg-surface-950 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                        }`}
                      >
                        <div className="font-mono text-xs font-semibold uppercase">
                          {opt.code}
                        </div>
                        <div className="text-[10px] opacity-80">{opt.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Voice Selector */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-300">
                    Voz cadastrada
                  </label>
                  <button
                    type="button"
                    onClick={onOpenVoicesTab}
                    className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    + Gerenciar vozes
                  </button>
                </div>

                {voices.length === 0 ? (
                  <button
                    type="button"
                    onClick={onOpenVoicesTab}
                    className="w-full rounded-xl border border-dashed border-surface-700 bg-surface-950 p-3 text-left text-xs text-zinc-400 transition hover:border-indigo-500/50 hover:text-zinc-200"
                  >
                    Nenhuma voz encontrada. Clique aqui para cadastrar na aba Minhas Vozes.
                  </button>
                ) : (
                  <>
                    <select
                      value={selectedVoiceId}
                      disabled={isJobRunning}
                      onChange={(e) => onSelectVoiceId(e.target.value)}
                      className="w-full rounded-xl border border-surface-700 bg-surface-950 px-3 py-2.5 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50"
                    >
                      {voices.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} ({v.duration_sec.toFixed(1)}s)
                        </option>
                      ))}
                    </select>

                    {selectedVoice && isOnline && (
                      <div className="mt-2 rounded-xl border border-surface-800 bg-surface-950 p-2">
                        <audio
                          key={selectedVoice.id}
                          controls
                          preload="none"
                          src={getVoiceSampleUrl(apiUrl, selectedVoice.id)}
                          className="h-8 w-full"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Chatterbox Emotion & Pacing Controls */}
              {engine === "chatterbox" && (
                <div className="space-y-3.5 rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3.5">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-indigo-200">
                        <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                        Emoção / Dramaticidade
                      </span>
                      <span className="rounded-md bg-surface-950 px-2 py-0.5 font-mono font-semibold text-indigo-300">
                        {exaggeration.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1.1}
                      step={0.05}
                      disabled={isJobRunning}
                      value={exaggeration}
                      onChange={(e) => setExaggeration(parseFloat(e.target.value))}
                      className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-surface-800 accent-indigo-500 disabled:opacity-50"
                    />
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-400">
                      <span>0.2 (Sério)</span>
                      <span>0.55 (Ideal)</span>
                      <span>1.1 (Dramático)</span>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-indigo-200">
                        Ritmo / Pausas da voz
                      </span>
                      <span className="rounded-md bg-surface-950 px-2 py-0.5 font-mono font-semibold text-indigo-300">
                        {cfgWeight.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={0.85}
                      step={0.05}
                      disabled={isJobRunning}
                      value={cfgWeight}
                      onChange={(e) => setCfgWeight(parseFloat(e.target.value))}
                      className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-surface-800 accent-indigo-500 disabled:opacity-50"
                    />
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-400">
                      <span>0.15 (Mais pausado)</span>
                      <span>0.45</span>
                      <span>0.85 (Mais rápido)</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Speed Slider */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
                    <Gauge className="h-3.5 w-3.5 text-zinc-400" />
                    Velocidade da fala
                  </span>
                  <span className="rounded-md bg-surface-950 px-2 py-0.5 font-mono font-semibold text-indigo-300">
                    {speed.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.2}
                  step={0.05}
                  disabled={isJobRunning}
                  value={speed}
                  onChange={(e) => setSpeed(parseFloat(e.target.value))}
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-surface-800 accent-indigo-500 disabled:opacity-50"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-500">
                  <span>0.8x (Lento)</span>
                  <span>1.0x</span>
                  <span>1.2x (Rápido)</span>
                </div>
              </div>

              {/* Paragraph Pause Slider */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
                    <PauseCircle className="h-3.5 w-3.5 text-zinc-400" />
                    Pausa entre parágrafos
                  </span>
                  <span className="rounded-md bg-surface-950 px-2 py-0.5 font-mono font-semibold text-indigo-300">
                    {paragraphPause.toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.0}
                  step={0.1}
                  disabled={isJobRunning}
                  value={paragraphPause}
                  onChange={(e) => setParagraphPause(parseFloat(e.target.value))}
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-surface-800 accent-indigo-500 disabled:opacity-50"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-500">
                  <span>0.2s</span>
                  <span>0.6s (Padrão)</span>
                  <span>2.0s</span>
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Generate Button */}
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={isSubmitting || isJobRunning || !isOnline || !selectedVoiceId}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:from-indigo-500 hover:to-violet-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Criando job assíncrono...
                  </>
                ) : isJobRunning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processando áudio longo...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Gerar Áudio ({ENGINE_META[engine].shortName})
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Row 3: Async Job Progress & Final Output Player */}
      {activeJob && (
        <section className="rounded-2xl border border-surface-700/80 bg-surface-900/95 p-5 shadow-xl shadow-black/25">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {isJobRunning ? (
                <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
              ) : activeJob.status === "completed" ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <XCircle className="h-5 w-5 text-rose-400" />
              )}
              <div>
                <h3 className="text-sm font-semibold text-white">
                  {activeJob.message || "Acompanhando processamento..."}
                </h3>
                <p className="text-xs text-zinc-400">
                  Motor:{" "}
                  <strong className="text-zinc-200">
                    {getEngineShortName(activeJob.engine)}
                  </strong>{" "}
                  · Voz: <strong className="text-zinc-200">{activeJob.voice_name}</strong> ·
                  Idioma:{" "}
                  <span className="font-mono uppercase text-zinc-200">
                    {activeJob.language}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right font-mono text-xs text-zinc-400">
                <div>Decorrido: {formatDuration(activeJob.elapsed_sec)}</div>
                {isJobRunning && activeJob.eta_sec !== null && (
                  <div className="text-indigo-300">
                    Restante ~{formatDuration(activeJob.eta_sec)}
                  </div>
                )}
              </div>

              {isJobRunning && (
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => void handleCancelJob()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <StopCircle className="h-3.5 w-3.5" />
                  Cancelar
                </button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-zinc-400">
                Bloco {activeJob.current_chunk} de {activeJob.total_chunks}
              </span>
              <span className="font-mono font-semibold text-indigo-300">
                {Math.round(activeJob.progress)}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-950">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  activeJob.status === "completed"
                    ? "bg-emerald-500"
                    : activeJob.status === "failed" || activeJob.status === "cancelled"
                      ? "bg-rose-500"
                      : "bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500"
                }`}
                style={{ width: `${Math.min(100, Math.max(2, activeJob.progress))}%` }}
              />
            </div>
          </div>

          {/* Error Detail */}
          {activeJob.status === "failed" && activeJob.error && (
            <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              <strong>Erro no processamento:</strong> {activeJob.error}
            </div>
          )}

          {/* Completed Audio Player & Download */}
          {activeJob.status === "completed" && isOnline && (
            <div className="mt-5 rounded-xl border border-emerald-500/25 bg-surface-950 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Volume2 className="h-5 w-5 text-emerald-400" />
                  <div>
                    <p className="text-sm font-medium text-white">
                      Áudio final pronto (MP3 192kbps · -16 LUFS)
                    </p>
                    <p className="text-xs text-zinc-400">
                      Duração final: {formatDuration(activeJob.duration_sec)} · Salvo no Google
                      Drive
                    </p>
                  </div>
                </div>

                <a
                  href={getDownloadUrl(apiUrl, activeJob.job_id, false)}
                  download={activeJob.output_filename ?? `${activeJob.job_id}.mp3`}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500"
                >
                  <Download className="h-4 w-4" />
                  Baixar MP3
                </a>
              </div>

              <audio
                key={activeJob.job_id}
                controls
                src={getDownloadUrl(apiUrl, activeJob.job_id, true)}
                className="h-10 w-full"
              />
            </div>
          )}
        </section>
      )}

      {/* Row 4: Recent Completed Jobs History */}
      {isOnline && recentJobs.length > 0 && (
        <section className="rounded-2xl border border-surface-700/80 bg-surface-900/70 p-5">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-zinc-400" />
            <h3 className="text-sm font-semibold text-zinc-200">
              Gerações Recentes no Google Drive
            </h3>
          </div>
          <div className="space-y-2">
            {recentJobs.slice(0, 6).map((job) => (
              <div
                key={job.job_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-surface-800 bg-surface-950/70 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-zinc-200">{job.voice_name}</span>
                    <span className="rounded bg-surface-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      {getEngineShortName(job.engine)}
                    </span>
                    <span className="font-mono text-[10px] uppercase text-zinc-500">
                      {job.language}
                    </span>
                    {job.duration_sec !== null && (
                      <span className="font-mono text-zinc-400">
                        {formatDuration(job.duration_sec)}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-500">{job.message}</p>
                </div>

                {job.status === "completed" ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveJob(job)}
                      className="inline-flex items-center gap-1 rounded-lg border border-surface-700 bg-surface-900 px-2.5 py-1.5 text-zinc-300 transition hover:border-indigo-500/50 hover:text-white"
                    >
                      <Play className="h-3 w-3" />
                      Ouvir
                    </button>
                    <a
                      href={getDownloadUrl(apiUrl, job.job_id, false)}
                      download={job.output_filename ?? `${job.job_id}.mp3`}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      <Download className="h-3 w-3" />
                      MP3
                    </a>
                  </div>
                ) : (
                  <span className="rounded-full bg-surface-800 px-2.5 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                    {job.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
