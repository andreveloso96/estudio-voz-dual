"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileAudio,
  Loader2,
  Mic,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { deleteVoice, getVoiceSampleUrl, uploadVoice } from "@/lib/api";
import type { VoiceItem } from "@/lib/types";

interface VoicesTabProps {
  apiUrl: string;
  isOnline: boolean;
  voices: VoiceItem[];
  isLoadingVoices: boolean;
  onRefreshVoices: () => Promise<void>;
  onSelectVoiceForGenerator: (voiceId: string) => void;
}

export function VoicesTab({
  apiUrl,
  isOnline,
  voices,
  isLoadingVoices,
  onRefreshVoices,
  onSelectVoiceForGenerator,
}: VoicesTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [voiceName, setVoiceName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localDuration, setLocalDuration] = useState<number | null>(null);
  const [languageHint, setLanguageHint] = useState("auto");
  const [manualRefText, setManualRefText] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleFileChange = (file: File | null) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setLocalDuration(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".wav") && !lower.endsWith(".mp3")) {
      setErrorMsg("Envie um arquivo de áudio no formato .wav ou .mp3.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    if (!voiceName.trim()) {
      const base = file.name.replace(/\.(wav|mp3)$/i, "").replace(/[_-]+/g, " ");
      setVoiceName(base.slice(0, 40));
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    const probe = new Audio(objectUrl);
    probe.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(probe.duration)) {
        setLocalDuration(probe.duration);
      }
    });
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isOnline || !apiUrl) {
      setErrorMsg("Conecte-se primeiro à URL pública do Colab na barra superior.");
      return;
    }
    if (!voiceName.trim()) {
      setErrorMsg("Informe um nome para a voz.");
      return;
    }
    if (!selectedFile) {
      setErrorMsg("Selecione um arquivo .wav ou .mp3 de 10 a 20 segundos.");
      return;
    }

    setIsUploading(true);
    try {
      const created = await uploadVoice(apiUrl, {
        name: voiceName.trim(),
        file: selectedFile,
        language: languageHint,
        refText: manualRefText.trim() || undefined,
      });

      setSuccessMsg(
        `Voz "${created.name}" salva no Google Drive com transcrição automática pronta!`
      );
      setVoiceName("");
      setSelectedFile(null);
      setManualRefText("");
      setLocalDuration(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await onRefreshVoices();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao cadastrar voz.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (voiceId: string) => {
    setDeletingId(voiceId);
    setErrorMsg(null);
    try {
      await deleteVoice(apiUrl, voiceId);
      setConfirmDeleteId(null);
      await onRefreshVoices();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao excluir voz.");
    } finally {
      setDeletingId(null);
    }
  };

  const durationWarning =
    localDuration !== null && (localDuration < 8 || localDuration > 25);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Upload Reference Voice */}
      <section className="lg:col-span-5">
        <div className="rounded-2xl border border-surface-700/80 bg-surface-900/90 p-5 shadow-xl shadow-black/20">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Cadastrar Nova Voz</h2>
              <p className="text-xs text-zinc-400">
                WAV ou MP3 limpo (10–20s). Transcrição automática via Whisper.
              </p>
            </div>
          </div>

          <form onSubmit={handleUpload} className="space-y-4">
            {/* Voice Name */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Nome da voz
              </label>
              <input
                type="text"
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                placeholder="Ex: Narrador Documentário PT-BR"
                maxLength={60}
                className="w-full rounded-xl border border-surface-700 bg-surface-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {/* File Dropzone */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Áudio de referência (.wav ou .mp3)
              </label>
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0] ?? null;
                  handleFileChange(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                className="group cursor-pointer rounded-xl border border-dashed border-surface-700 bg-surface-950/70 p-5 text-center transition hover:border-indigo-500/70 hover:bg-surface-950"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".wav,.mp3,audio/wav,audio/mpeg"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-surface-800 text-zinc-400 transition group-hover:bg-indigo-500/15 group-hover:text-indigo-400">
                  {selectedFile ? (
                    <FileAudio className="h-5 w-5 text-indigo-400" />
                  ) : (
                    <Upload className="h-5 w-5" />
                  )}
                </div>
                {selectedFile ? (
                  <div>
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {selectedFile.name}
                    </p>
                    <p className="mt-1 text-xs text-zinc-400">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                      {localDuration !== null && ` · ${localDuration.toFixed(1)}s`}
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-zinc-300">
                      Clique para selecionar ou arraste o arquivo
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      Ideal: 10 a 20 segundos, sem ruído de fundo nem música
                    </p>
                  </div>
                )}
              </div>

              {previewUrl && (
                <div className="mt-3 rounded-xl border border-surface-800 bg-surface-950 p-2.5">
                  <audio controls src={previewUrl} className="h-8 w-full" />
                </div>
              )}

              {durationWarning && localDuration !== null && (
                <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-300">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Duração detectada: {localDuration.toFixed(1)}s. Para melhor clonagem no
                  Chatterbox e no XTTS-v2, recomenda-se entre 10 e 20 segundos.
                </p>
              )}
            </div>

            {/* Language hint + Optional manual ref text */}
            <div className="rounded-xl border border-surface-800 bg-surface-950/60 p-3">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-zinc-400 hover:text-zinc-200"
              >
                <span>Opções avançadas de transcrição (opcional)</span>
                <span>{showAdvanced ? "Ocultar" : "Mostrar"}</span>
              </button>

              {showAdvanced && (
                <div className="mt-3 space-y-3 border-t border-surface-800 pt-3">
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">
                      Idioma falado na amostra (guia para o Whisper)
                    </label>
                    <select
                      value={languageHint}
                      onChange={(e) => setLanguageHint(e.target.value)}
                      className="w-full rounded-lg border border-surface-700 bg-surface-900 px-3 py-2 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="auto">Detectar automaticamente</option>
                      <option value="pt">Português (pt)</option>
                      <option value="es">Espanhol (es)</option>
                      <option value="en">Inglês (en)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">
                      Transcrição manual (deixe em branco para usar faster-whisper)
                    </label>
                    <textarea
                      rows={2}
                      value={manualRefText}
                      onChange={(e) => setManualRefText(e.target.value)}
                      placeholder="Texto exato falado na amostra de referência..."
                      className="w-full rounded-lg border border-surface-700 bg-surface-900 px-3 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            {!isOnline && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  O botão abaixo está desativado porque o motor está <strong>Offline</strong>.
                  Clique em <strong>&ldquo;Ligar Motor Grátis no Colab&rdquo;</strong> lá no
                  topo da página primeiro!
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={isUploading || !isOnline}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Convertendo 24kHz e transcrevendo...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Salvar Voz no Google Drive
                </>
              )}
            </button>
          </form>
        </div>
      </section>

      {/* Right: Saved Voices List */}
      <section className="lg:col-span-7">
        <div className="rounded-2xl border border-surface-700/80 bg-surface-900/90 p-5 shadow-xl shadow-black/20">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Vozes Salvas no Google Drive
              </h2>
              <p className="text-xs text-zinc-400">
                Persistidas em{" "}
                <code className="font-mono text-[11px] text-zinc-300">
                  /MyDrive/EstudioVoz/voices
                </code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onRefreshVoices()}
              disabled={isLoadingVoices || !isOnline}
              className="inline-flex items-center gap-1.5 rounded-lg border border-surface-700 bg-surface-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white disabled:opacity-40"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoadingVoices ? "animate-spin" : ""}`} />
              Atualizar
            </button>
          </div>

          {!isOnline ? (
            <div className="rounded-xl border border-surface-800 bg-surface-950/60 p-8 text-center">
              <p className="text-sm font-medium text-zinc-300">Servidor offline</p>
              <p className="mt-1 text-xs text-zinc-500">
                Inicie o notebook no Google Colab e cole a URL do Cloudflare Tunnel acima para
                listar suas vozes do Google Drive.
              </p>
            </div>
          ) : isLoadingVoices && voices.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
              Carregando biblioteca de vozes...
            </div>
          ) : voices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-surface-700 bg-surface-950/50 p-10 text-center">
              <Mic className="mx-auto mb-2.5 h-7 w-7 text-zinc-600" />
              <p className="text-sm font-medium text-zinc-300">
                Nenhuma voz cadastrada ainda
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Envie uma amostra de 10 a 20 segundos ao lado para clonar sua primeira voz.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {voices.map((voice) => (
                <div
                  key={voice.id}
                  className="rounded-xl border border-surface-700/80 bg-surface-950/80 p-4 transition hover:border-surface-700"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-semibold text-white">
                          {voice.name}
                        </h3>
                        <span className="inline-flex items-center gap-1 rounded-md border border-surface-700 bg-surface-900 px-2 py-0.5 font-mono text-[11px] text-zinc-400">
                          <Clock className="h-3 w-3" />
                          {voice.duration_sec.toFixed(1)}s
                        </span>
                        {voice.language && (
                          <span className="rounded-md border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-indigo-300">
                            {voice.language}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                        <span className="text-zinc-500">Transcrição: </span>&ldquo;
                        {voice.ref_text}&rdquo;
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectVoiceForGenerator(voice.id)}
                        className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/25"
                      >
                        Usar voz
                      </button>

                      {confirmDeleteId === voice.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === voice.id}
                            onClick={() => void handleDelete(voice.id)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                          >
                            {deletingId === voice.id ? "..." : "Confirmar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-surface-700 px-2 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(voice.id)}
                          title="Excluir voz"
                          className="rounded-lg border border-surface-700 bg-surface-900 p-1.5 text-zinc-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Audio Sample Player */}
                  <div className="mt-3">
                    <audio
                      controls
                      preload="none"
                      src={getVoiceSampleUrl(apiUrl, voice.id)}
                      className="h-9 w-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
