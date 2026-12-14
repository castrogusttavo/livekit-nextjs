import { AccessToken, RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";
import { NextResponse } from "next/server";

// The token is created on the server: the API secret never reaches the browser.
export async function POST(req: Request) {
  const { room, name } = (await req.json()) as { room?: string; name?: string };

  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const url = process.env.NEXT_PUBLIC_LIVEKIT_URL;
  if (!apiKey || !apiSecret || !url) {
    return NextResponse.json({ error: "LiveKit env vars are missing" }, { status: 500 });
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
