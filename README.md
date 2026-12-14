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

## ⚠️ Segurança: `/api/token` é aberto

Este projeto é um **exemplo para rodar localmente**. A rota `POST /api/token` (`src/app/api/token/route.ts`) **não tem autenticação**: quem conseguir chamá-la recebe um token válido, entra em qualquer sala e ainda dispara o agente de IA, que usa a sua chave de modelo (OpenAI ou Gemini) e gera custo.

Antes de expor o app na internet:

- exija login na rota (sessão, JWT ou o que o seu sistema já usa) e deduza o nome do usuário da sessão, em vez de aceitar o `name` enviado pelo navegador;
- defina quais salas cada usuário pode abrir, em vez de aceitar qualquer `room`;
- limite a taxa de chamadas (rate limit) e o tamanho do corpo da requisição;
- mantenha `LIVEKIT_API_SECRET` e as chaves de modelo apenas em variáveis de ambiente do servidor, nunca no repositório (`.env*` já está no `.gitignore`);
- troque `devkey` e `secret`: eles são as credenciais públicas do modo dev do LiveKit e só servem na sua máquina.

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
- Proteja `/api/token` com a autenticação do seu sistema (veja o aviso de segurança acima).
- Rode o agente como serviço (`uv run agent.py start`) perto do servidor LiveKit.
