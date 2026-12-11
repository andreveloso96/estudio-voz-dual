import type {
  GenerateRequest,
  GenerateResponse,
  HealthResponse,
  JobInfo,
  JobsListResponse,
  VoiceItem,
  VoicesListResponse,
} from "./types";

export const STORAGE_API_URL_KEY = "estudio_voz_api_url";
export const STORAGE_ACTIVE_JOB_KEY = "estudio_voz_active_job_id";

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed.replace(/\/+$/, "");
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 15000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Tempo limite excedido ao conectar com o servidor no Colab.");
    }
    throw new Error(
      "Não foi possível conectar ao túnel do Colab. Verifique se a URL está correta e o servidor está ativo."
    );
  } finally {
    clearTimeout(timer);
  }
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail = `Erro HTTP ${response.status}`;
    try {
      const data = (await response.json()) as { detail?: string; message?: string };
      if (data?.detail) detail = data.detail;
      else if (data?.message) detail = data.message;
    } catch {
      const text = await response.text().catch(() => "");
      if (text) detail = text.slice(0, 200);
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export async function checkHealth(baseUrl: string): Promise<HealthResponse> {
  const clean = normalizeBaseUrl(baseUrl);
  if (!clean) throw new Error("URL da API não configurada.");
  const res = await fetchWithTimeout(`${clean}/api/health`, { cache: "no-store" }, 8000);
  return parseJsonOrThrow<HealthResponse>(res);
}

export async function listVoices(baseUrl: string): Promise<VoiceItem[]> {
  const clean = normalizeBaseUrl(baseUrl);
  const res = await fetchWithTimeout(`${clean}/api/voices`, { cache: "no-store" }, 15000);
  const data = await parseJsonOrThrow<VoicesListResponse>(res);
  return data.voices ?? [];
}

export async function uploadVoice(
  baseUrl: string,
  params: {
    name: string;
    file: File;
    language?: string;
    refText?: string;
  }
): Promise<VoiceItem> {
  const clean = normalizeBaseUrl(baseUrl);
  const form = new FormData();
  form.append("name", params.name.trim());
  form.append("file", params.file);
  if (params.language && params.language !== "auto") {
    form.append("language", params.language);
  }
  if (params.refText && params.refText.trim()) {
    form.append("ref_text", params.refText.trim());
  }

  const res = await fetchWithTimeout(
    `${clean}/api/voices`,
    {
      method: "POST",
      body: form,
    },
    180000
  );
  return parseJsonOrThrow<VoiceItem>(res);
}

export async function deleteVoice(baseUrl: string, voiceId: string): Promise<void> {
  const clean = normalizeBaseUrl(baseUrl);
  const res = await fetchWithTimeout(
    `${clean}/api/voices/${encodeURIComponent(voiceId)}`,
    { method: "DELETE" },
    15000
  );
  await parseJsonOrThrow<{ status: string }>(res);
}

export function getVoiceSampleUrl(baseUrl: string, voiceId: string): string {
  const clean = normalizeBaseUrl(baseUrl);
  return `${clean}/api/voices/${encodeURIComponent(voiceId)}/audio`;
}

export async function startGeneration(
  baseUrl: string,
  payload: GenerateRequest
): Promise<GenerateResponse> {
  const clean = normalizeBaseUrl(baseUrl);
  const res = await fetchWithTimeout(
    `${clean}/api/generate`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    30000
  );
  return parseJsonOrThrow<GenerateResponse>(res);
}

export async function getJobStatus(baseUrl: string, jobId: string): Promise<JobInfo> {
  const clean = normalizeBaseUrl(baseUrl);
  const res = await fetchWithTimeout(
    `${clean}/api/jobs/${encodeURIComponent(jobId)}`,
    { cache: "no-store" },
    12000
  );
  return parseJsonOrThrow<JobInfo>(res);
}

export async function listJobs(baseUrl: string): Promise<JobInfo[]> {
  const clean = normalizeBaseUrl(baseUrl);
  const res = await fetchWithTimeout(`${clean}/api/jobs`, { cache: "no-store" }, 15000);
  const data = await parseJsonOrThrow<JobsListResponse>(res);
  return data.jobs ?? [];
}

export async function cancelJob(baseUrl: string, jobId: string): Promise<void> {
  const clean = normalizeBaseUrl(baseUrl);
  const res = await fetchWithTimeout(
    `${clean}/api/jobs/${encodeURIComponent(jobId)}/cancel`,
    { method: "POST" },
    12000
  );
  await parseJsonOrThrow<{ status: string }>(res);
}

export async function unloadEngine(baseUrl: string): Promise<void> {
  const clean = normalizeBaseUrl(baseUrl);
  const res = await fetchWithTimeout(
    `${clean}/api/engine/unload`,
    { method: "POST" },
    20000
  );
  await parseJsonOrThrow<{ status: string }>(res);
}

export function getDownloadUrl(baseUrl: string, jobId: string, inline = false): string {
  const clean = normalizeBaseUrl(baseUrl);
  const suffix = inline ? "?inline=1" : "";
  return `${clean}/api/download/${encodeURIComponent(jobId)}${suffix}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return "--:--";
  }
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}
