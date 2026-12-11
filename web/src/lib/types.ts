export type EngineId = "chatterbox" | "xtts_v2";
export type LanguageCode = "pt" | "es" | "en";

export interface GpuInfo {
  name: string;
  vram_used_gb: number;
  vram_total_gb: number;
}

export interface HealthResponse {
  status: "online" | string;
  loaded_engine: EngineId | string | null;
  engine_status: "idle" | "loading" | "ready" | "generating" | string;
  gpu: GpuInfo | null;
  engines_available: {
    chatterbox?: boolean;
    xtts_v2?: boolean;
  };
  drive_dir: string;
}

export interface VoiceItem {
  id: string;
  name: string;
  ref_text: string;
  language: string;
  duration_sec: number;
  created_at: string;
  sample_url: string;
}

export interface VoicesListResponse {
  voices: VoiceItem[];
}

export interface GenerateRequest {
  engine: EngineId;
  language: LanguageCode;
  voice_id: string;
  text: string;
  speed: number;
  paragraph_pause: number;
  exaggeration?: number;
  cfg_weight?: number;
}

export interface GenerateResponse {
  job_id: string;
  status: JobStatus;
  total_chunks: number;
}

export type JobStatus =
  | "queued"
  | "loading_engine"
  | "processing"
  | "stitching"
  | "completed"
  | "failed"
  | "cancelled";

export interface JobInfo {
  job_id: string;
  status: JobStatus;
  engine: string;
  language: LanguageCode;
  voice_id: string;
  voice_name: string;
  current_chunk: number;
  total_chunks: number;
  progress: number;
  message: string;
  elapsed_sec: number;
  eta_sec: number | null;
  duration_sec: number | null;
  output_filename: string | null;
  error: string | null;
  created_at: string;
}

export interface JobsListResponse {
  jobs: JobInfo[];
}

export const ENGINE_META: Record<
  EngineId,
  {
    name: string;
    shortName: string;
    badge: string;
    description: string;
    highlight: string;
  }
> = {
  chatterbox: {
    name: "Chatterbox Multilingual",
    shortName: "Chatterbox",
    badge: "Recomendado · Emoção",
    description:
      "Motor mais natural e humano (Resemble AI). Permite controlar o nível de emoção e dramaticidade em PT-BR, ES e EN.",
    highlight: "Com controle de Emoção e Ritmo · Ideal para YouTube",
  },
  xtts_v2: {
    name: "XTTS-v2 (Vozes Graves)",
    shortName: "XTTS-v2",
    badge: "Timbre Fiel",
    description:
      "Clonagem de voz muito fiel para vozes masculinas graves e narrações pausadas sem embolar palavras (PT-BR, ES e EN).",
    highlight: "Coqui XTTS-v2 · Estável em vídeos longos",
  },
};

export function getEngineShortName(engine: string | null | undefined): string {
  if (!engine) return "VRAM Livre";
  if (engine in ENGINE_META) {
    return ENGINE_META[engine as EngineId].shortName;
  }
  return engine;
}

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string; native: string }[] = [
  { code: "pt", label: "Português", native: "PT-BR" },
  { code: "es", label: "Espanhol", native: "ES" },
  { code: "en", label: "Inglês", native: "EN" },
];
