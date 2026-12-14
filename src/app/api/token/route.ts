import { timingSafeEqual } from "node:crypto";
import { AccessToken, RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";
import { NextResponse } from "next/server";

// Very small in-memory rate limit per client IP (enough for one instance).
const hits = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 1000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return recent.length > MAX_PER_WINDOW;
}

function sameCode(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// The token is created on the server: the API secret never reaches the browser.
export async function POST(req: Request) {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (limited(ip)) {
    return NextResponse.json({ error: "Muitas tentativas. Aguarde um minuto." }, { status: 429 });
  }

  const { room, name, code } = (await req.json().catch(() => ({}))) as {
    room?: string;
    name?: string;
    code?: string;
  };

  // Access code: required in production, so strangers cannot use your agent (and your model key).
  const accessCode = process.env.ACCESS_CODE;
  if (!accessCode && process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "ACCESS_CODE is not configured" }, { status: 500 });
  }
  if (accessCode && !sameCode(String(code ?? ""), accessCode)) {
    return NextResponse.json({ error: "Código de acesso inválido" }, { status: 401 });
  }

  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  // Read at runtime (not baked into the build), so one image works on any server.
  let url = process.env.LIVEKIT_URL ?? process.env.NEXT_PUBLIC_LIVEKIT_URL;
  if (!apiKey || !apiSecret || !url) {
    return NextResponse.json({ error: "LiveKit env vars are missing" }, { status: 500 });
  }
  // A path like "/livekit" (behind a reverse proxy) becomes wss://<same host>/livekit,
  // so it works from any IP or domain that reaches the app.
  if (url.startsWith("/")) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    const secure = (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "")) === "https";
    url = `${secure ? "wss" : "ws"}://${host}${url}`;
  }

  const roomName = (room ?? "").trim().slice(0, 64);
  const userName = (name ?? "").trim().slice(0, 64);
  if (!roomName || !userName) {
    return NextResponse.json({ error: "room and name are required" }, { status: 400 });
  }

  const token = new AccessToken(apiKey, apiSecret, {
    identity: `${userName}-${crypto.randomUUID().slice(0, 8)}`,
    name: userName,
    ttl: "1h",
  });
  token.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });

  // Asks LiveKit to send the AI agent to this room as soon as the user joins.
  token.roomConfig = new RoomConfiguration({
    agents: [new RoomAgentDispatch({ agentName: process.env.LIVEKIT_AGENT_NAME ?? "assistente" })],
  });

  return NextResponse.json({ token: await token.toJwt(), url });
}
