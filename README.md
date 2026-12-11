# EstúdioVoz Dual — Clonagem de Voz e Áudios Longos (100% Gratuito)

Plataforma web própria para geração de narrações longas (**30 a 40 minutos por geração**) com **clonagem de voz** e suporte a **dois motores de IA intercambiáveis** rodando gratuitamente em GPU T4 (Google Colab), com painel dark mode pronto para deploy gratuito na Vercel.

---

## Arquitetura do Repositório

```text
estudio-voz-dual/
├── web/                                  # Frontend Next.js 15 + Tailwind CSS (Vercel Free)
│   ├── src/
│   │   ├── app/                          # Layout dark mode, página principal e estilos
│   │   ├── components/
│   │   │   ├── TopBar.tsx                # URL do Cloudflare Tunnel (localStorage), status e VRAM
│   │   │   ├── VoicesTab.tsx             # Upload (.wav/.mp3), player e gestão de vozes no Drive
│   │   │   └── GeneratorTab.tsx          # Dual-Engine, roteiro 30k+ chars, polling anti-timeout e MP3
│   │   └── lib/
│   │       ├── api.ts                    # Cliente HTTP para a API FastAPI do Colab
│   │       └── types.ts                  # Tipagens TypeScript e metadados dos motores
│   └── package.json
├── colab/
│   └── Motor_Voz_Dual_Gratis.ipynb       # Backend FastAPI + EngineManager + F5-TTS + Fish Speech 1.5
└── README.md
```

### Como funciona o Dual-Engine sem conflito de pacotes e sem estourar 16GB de VRAM
1. **Ambientes isolados (`uv` venvs)**: No Google Colab, `f5-tts` é instalado em `/content/venvs/f5` e `fish-speech` (v1.5) em `/content/venvs/fish`. Isso elimina completamente conflitos de `torch`/`torchaudio` e dependências entre os dois projetos.
2. **Singleton `EngineManager`**: Apenas **um** motor fica carregado na GPU T4 por vez (`f5_ptbr` ou `fish_15`). Ao trocar o motor no painel web, o backend descarrega o anterior (`del model`, `gc.collect()`, `torch.cuda.empty_cache()` + encerramento limpo do processo worker) antes de carregar o novo na VRAM.
3. **Transcrição econômica**: Ao cadastrar uma voz em `POST /api/voices`, o áudio é convertido para WAV 24kHz mono limpo e transcrito via `faster-whisper`, que é descarregado da memória imediatamente após o término.
4. **Smart Chunking + Costura + Masterização**: Roteiros de 30.000+ caracteres são divididos por parágrafos (`\n\n`) e fatiados em blocos de 220–320 caracteres respeitando pontuação final (`.`, `!`, `?`, `;`), com até 2 retentativas automáticas por bloco. Ao final, os blocos são costurados com `0.2s` entre frases do mesmo parágrafo e a pausa configurada pelo usuário entre parágrafos (padrão `0.6s`), normalizados para **`-16 LUFS`** (`ffmpeg loudnorm`) e exportados em **MP3 192kbps**.
5. **Persistência inteligente**: Vozes (`.wav` + `.json`) e áudios finais (`.mp3`) ficam salvos permanentemente em `/content/drive/MyDrive/EstudioVoz`. Os pesos dos modelos de IA ficam no SSD local do Colab (`/content/estudio_voz/models`) para não consumir sua cota gratuita do Google Drive.

---

## 1) Deploy Gratuito do Frontend na Vercel (`/web`)

1. Suba este repositório para sua conta no **GitHub**.
2. Acesse [vercel.com](https://vercel.com), clique em **Add New → Project** e importe o repositório.
3. Em **Root Directory**, clique em **Edit** e selecione **`web`**.
4. Framework Preset será detectado automaticamente como **Next.js**. Nenhuma variável de ambiente é obrigatória.
5. Clique em **Deploy**. Em ~1 minuto seu painel estará online em `https://seu-projeto.vercel.app`.

### Rodar o Frontend localmente (opcional)
```bash
cd web
npm install
npm run dev
# Acesse http://localhost:3000
```

---

## 2) Subir o Motor GPU Gratuito no Google Colab (`/colab`)

1. Abra [colab.research.google.com](https://colab.research.google.com) e faça upload do arquivo **`colab/Motor_Voz_Dual_Gratis.ipynb`** (ou abra diretamente do seu GitHub pelo Colab).
2. No menu superior do Colab, ative a GPU gratuita:
   **Ambiente de execução → Alterar tipo de ambiente de execução → GPU T4 → Salvar**.
3. Execute a **Célula 1** (*Setup Completo, Google Drive e Motores Isolados*):
   - Autorize a montagem do Google Drive quando solicitado.
   - *(Opcional)* Se o Hugging Face exigir autenticação para baixar `fishaudio/fish-speech-1.5`, aceite os termos na página do modelo no Hugging Face e cole seu token gratuito no campo `HF_TOKEN` (ou salve nos *Secrets* do Colab como `HF_TOKEN`).
   - Aguarde a criação dos dois ambientes isolados (~3 a 5 minutos na primeira execução da sessão).
4. Execute a **Célula 2** (*Iniciar Servidor FastAPI + Túnel Público Cloudflare*):
   - Aguarde alguns segundos até aparecer no console o banner com a URL:
     ```text
     👉  https://xxxx-xxxx.trycloudflare.com
     ```
5. Copie essa URL e cole na barra superior do seu painel na Vercel e clique em **Conectar**.
   - O indicador ficará **Online** e mostrará o status da GPU T4 e qual motor está na VRAM.

---

## 3) Fluxo de Uso

1. **Aba "Minhas Vozes"**:
   - Envie um áudio limpo (`.wav` ou `.mp3`, idealmente **10 a 20 segundos**, sem música/ruído de fundo) e dê um nome.
   - O backend converte para 24kHz mono, transcreve automaticamente com `faster-whisper` e salva no Google Drive.
2. **Aba "Gerador de Áudio Longo"**:
   - Escolha o motor:
     - **F5-TTS PT-BR** (`firstpixel/F5-TTS-pt-br`): máxima naturalidade em Português Brasileiro e narração longa estável.
     - **Fish Speech 1.5** (`fishaudio/fish-speech-1.5`): síntese multilíngue (`pt`, `es`, `en`) mantendo a mesma voz clonada e maior variação dramática.
   - Selecione o idioma do texto (`pt`, `es`, `en`), a voz cadastrada, a velocidade (`0.8x` a `1.2x`) e a pausa entre parágrafos (`0.6s` padrão).
   - Cole seu roteiro (30.000+ caracteres) e clique em **Gerar Áudio**.
   - O painel acompanha o progresso em tempo real via polling a cada 2 segundos (anti-timeout) e libera o player + botão **Baixar MP3** ao concluir.

---

## Endpoints da API (FastAPI - Porta 8000)

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Status online, motor carregado na VRAM e uso da GPU T4 |
| `POST` | `/api/engine/unload` | Descarrega manualmente o motor atual e libera VRAM |
| `GET` | `/api/voices` | Lista vozes persistidas no Google Drive |
| `POST` | `/api/voices` | Cadastra voz (converte WAV 24kHz + transcreve com `faster-whisper`) |
| `GET` | `/api/voices/{voice_id}/audio` | Stream da amostra `.wav` da voz |
| `DELETE` | `/api/voices/{voice_id}` | Remove voz e transcrição do Google Drive |
| `POST` | `/api/generate` | Inicia job assíncrono de geração longa |
| `GET` | `/api/jobs` | Lista histórico recente de jobs |
| `GET` | `/api/jobs/{job_id}` | Progresso em tempo real (`current_chunk`, `total_chunks`, `progress`, `eta_sec`) |
| `POST` | `/api/jobs/{job_id}/cancel` | Cancela um job em andamento |
| `GET` | `/api/download/{job_id}` | Download do `.mp3` final (`?inline=1` para reprodução no player) |

---

## Dicas para Gerações de 30–40 Minutos no Colab Free
- Mantenha a aba do Google Colab aberta durante a geração para evitar desconexão por inatividade.
- Como o estado do job fica salvo no servidor e o `job_id` ativo fica no `localStorage`, você pode recarregar a página do painel na Vercel sem perder o acompanhamento do progresso.
- Todos os arquivos finais permanecem salvos em `/content/drive/MyDrive/EstudioVoz/outputs/` mesmo após encerrar a sessão do Colab.
