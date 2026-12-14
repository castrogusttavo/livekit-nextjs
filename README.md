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

## Segurança

- **Código de acesso:** a rota `POST /api/token` exige o `ACCESS_CODE` (campo na tela inicial). Em produção (`NODE_ENV=production`) ela recusa tudo se o `ACCESS_CODE` não estiver definido. Sem isso, qualquer pessoa receberia um token, entraria em qualquer sala e acionaria o agente, que gasta a sua chave de modelo (OpenAI ou Gemini).
- **Limite de uso:** no máximo 10 pedidos de token por minuto por IP (em memória, serve para uma instância).
- **Isto é uma proteção simples, não um sistema de login.** Para muitos usuários, troque por autenticação de verdade (sessão ou JWT), tire o nome do usuário da sessão e defina quais salas cada um pode abrir.
- Mantenha `LIVEKIT_API_SECRET` e as chaves de modelo apenas em variáveis de ambiente do servidor, nunca no repositório (`.env*` já está no `.gitignore`).
- Troque `devkey` e `secret`: são as credenciais públicas do modo dev do LiveKit e só servem na sua máquina.

## Variáveis de ambiente

| Arquivo | Variável | Para quê |
|---|---|---|
| `.env.local` | `LIVEKIT_URL` | URL do servidor LiveKit (`ws://` local, `wss://` em produção), lida em tempo de execução |
| `.env.local` | `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | assinam o token (só servidor) |
| `.env.local` | `ACCESS_CODE` | código pedido na tela inicial (opcional em dev, obrigatório em produção) |
| `.env.local` | `LIVEKIT_AGENT_NAME` | nome do agente a chamar (igual ao `agent_name` em `agent.py`) |
| `agent/.env` | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | o agente conecta no mesmo servidor |
| `agent/.env` | `OPENAI_API_KEY` | STT, LLM e TTS (opção A) |
| `agent/.env` | `GOOGLE_API_KEY` | Gemini Live, voz de entrada e saída num só modelo (opção B) |

## Onde mexer

- **Trocar modelos ou voz:** `agent/agent.py` (`AgentSession`). Qualquer combinação de STT, LLM e TTS dos plugins do LiveKit funciona.
- **Dar poderes ao agente:** adicione métodos com `@function_tool` na classe `Assistente` (consultar banco, abrir chamado, agendar).
- **Mudar o visual:** `src/components/Call.tsx` e `src/app/globals.css`.
- **Avatar em vídeo para o agente:** veja os exemplos de avatar em https://github.com/livekit/agents/tree/main/examples/avatar.

## Produção (VPS com Docker)

Tudo roda numa máquina: servidor LiveKit, app Next.js e agente, via `docker-compose.prod.yml`.

```
Navegador ──https──▶ nginx (meet.exemplo.com) ──▶ app :3010
Navegador ──wss────▶ nginx (lk.exemplo.com)   ──▶ LiveKit :7880
Navegador ──UDP 7882 / TCP 7881 direto────────▶ LiveKit   (mídia, sem passar pelo nginx)
Agente ──ws://livekit:7880──▶ LiveKit  (rede interna do Docker)
```

1. **DNS:** dois registros A para o IP da máquina, `meet` e `lk`. No Cloudflare, os dois como **só DNS** (nuvem cinza): o proxy deles não repassa UDP.
2. **Firewall:** libere a entrada de **7881/TCP e 7882/UDP**. Se o provedor da VPS tiver firewall no painel, é lá que se libera. Sem isso a tela abre e a sala conecta, mas áudio e vídeo não chegam.
3. **Variáveis:** copie `.env.production.example` para `.env` e preencha (`LIVEKIT_PUBLIC_URL=wss://lk.exemplo.com`, chave e segredo novos e aleatórios, `ACCESS_CODE`, `GOOGLE_API_KEY` ou outra chave de modelo). Não faça commit do `.env`.
4. **Subir:** `docker compose -f docker-compose.prod.yml up -d --build`.
5. **HTTPS:** use os exemplos em `deploy/nginx/` (troque os domínios), ative os sites e emita os certificados com `certbot --nginx -d meet.exemplo.com` e `certbot --nginx -d lk.exemplo.com`.

Notas:

- O `deploy/livekit.yaml` não tem segredos: chave e segredo entram pela variável `LIVEKIT_KEYS`.
- Redes que bloqueiam UDP e TCP nessas portas não conectam sem o TURN do LiveKit (porta 5349 com TLS), que este exemplo não configura.
- Rode o agente perto do servidor LiveKit; na LiveKit Cloud você também pode hospedá-lo por lá.
