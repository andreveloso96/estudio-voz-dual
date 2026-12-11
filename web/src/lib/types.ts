export type EngineId = "f5_ptbr" | "fish_15";
export type LanguageCode = "pt" | "es" | "en";

export interface GpuInfo {
  name: string;
  vram_used_gb: number;
  vram_total_gb: number;
}

export interface HealthResponse {
  status: "online" | string;
  loaded_engine: EngineId | null;
  engine_status: "idle" | "loading" | "ready" | "generating" | string;
  gpu: GpuInfo | null;
  engines_available: {
    f5_ptbr: boolean;
    fish_15: boolean;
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
  engine: EngineId;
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
  f5_ptbr: {
    name: "F5-TTS PT-BR",
    shortName: "F5-TTS PT-BR",
    badge: "Nativo PT-BR",
    description:
      "Foco em Português Brasileiro nativo, dicção natural e narração longa super estável.",
    highlight: "Checkpoint firstpixel/F5-TTS-pt-br",
  },
  fish_15: {
    name: "Fish Speech 1.5",
    shortName: "Fish Speech 1.5",
    badge: "Multilíngue",
    description:
      "Foco em Multilíngue (PT/ES/EN com a mesma voz clonada) e maior variação dramática.",
    highlight: "Modelo fishaudio/fish-speech-1.5",
  },
};

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string; native: string }[] = [
  { code: "pt", label: "Português", native: "PT-BR" },
  { code: "es", label: "Espanhol", native: "ES" },
  { code: "en", label: "Inglês", native: "EN" },
];
