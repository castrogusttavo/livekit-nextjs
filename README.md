# livekit-nextjs

Videochamada com **visual próprio** e **agente de IA por voz**, usando Next.js, LiveKit e LiveKit Agents.

```
Navegador (Next.js) ──WebRTC──▶ LiveKit server ◀──WebRTC── Agente de IA (Python)
        │                                                        │
        └── POST /api/token (gera o JWT)                         └── STT → LLM → TTS
```

## Como funciona

1. A página (`src/app/page.tsx`) pede um token para `POST /api/token`.
2. A rota (`src/app/api/token/route.ts`) assina o token com o segredo da API (que fica só no servidor) e já pede o agente `assistente` para a sala (`RoomAgentDispatch`).
3. O componente `src/components/Call.tsx` entra na sala com `<LiveKitRoom>`, mostra as câmeras, o estado do agente (ouvindo, pensando, falando) e a transcrição ao vivo.
4. O agente (`agent/agent.py`) entra na sala como participante: ouve (STT), pensa (LLM, pode chamar funções) e responde por voz (TTS).

## Rodando

Precisa de Docker, Node 20+, [uv](https://docs.astral.sh/uv/) e uma chave da OpenAI **ou** do Gemini (se `OPENAI_API_KEY` estiver vazia, o agente usa o Gemini Live com `GOOGLE_API_KEY`).

```bash
# 1. servidor LiveKit local (modo dev: chave devkey / segredo secret)
docker compose up -d

# 2. app Next.js
cp .env.example .env.local
npm install
npm run dev            # http://localhost:3000

# 3. agente (outro terminal)
cd agent
cp .env.example .env   # preencha OPENAI_API_KEY ou GOOGLE_API_KEY
uv sync
uv run agent.py dev
```

Abra `http://localhost:3000`, escolha um nome e uma sala, permita câmera e microfone e converse.

Para testar o agente só no terminal, sem navegador: `uv run agent.py console`.

## Variáveis de ambiente

| Arquivo | Variável | Para quê |
|---|---|---|
| `.env.local` | `NEXT_PUBLIC_LIVEKIT_URL` | URL do servidor LiveKit (`ws://` local, `wss://` em produção) |
| `.env.local` | `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | assinam o token (só servidor) |
| `.env.local` | `LIVEKIT_AGENT_NAME` | nome do agente a chamar (igual ao `agent_name` em `agent.py`) |
| `agent/.env` | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | o agente conecta no mesmo servidor |
| `agent/.env` | `OPENAI_API_KEY` | STT, LLM e TTS (opção A) |
| `agent/.env` | `GOOGLE_API_KEY` | Gemini Live, voz de entrada e saída num só modelo (opção B) |

## Onde mexer

- **Trocar modelos ou voz:** `agent/agent.py` (`AgentSession`). Qualquer combinação de STT, LLM e TTS dos plugins do LiveKit funciona.
- **Dar poderes ao agente:** adicione métodos com `@function_tool` na classe `Assistente` (consultar banco, abrir chamado, agendar).
- **Mudar o visual:** `src/components/Call.tsx` e `src/app/globals.css`.
- **Avatar em vídeo para o agente:** veja os exemplos de avatar em https://github.com/livekit/agents/tree/main/examples/avatar.

## Produção

- Use a [LiveKit Cloud](https://cloud.livekit.io) ou hospede o servidor (https://docs.livekit.io/transport/self-hosting/). Em ambos, troque URL, chave e segredo.
- Proteja `/api/token` com a autenticação do seu sistema; hoje qualquer visitante recebe um token.
- Rode o agente como serviço (`uv run agent.py start`) perto do servidor LiveKit.
