"use client";

import { useState } from "react";
import { Call } from "@/components/Call";

type Session = { token: string; url: string };

export default function Home() {
  const [name, setName] = useState("");
  const [room, setRoom] = useState("sala-1");
  const [code, setCode] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, room, code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha ao obter o token");
      setSession(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado");
    } finally {
      setLoading(false);
    }
  }

  if (session) {
    return <Call token={session.token} serverUrl={session.url} onLeave={() => setSession(null)} />;
  }

  return (
    <main className="lobby">
      <form onSubmit={join}>
        <h1>Videochamada com IA</h1>
        <p>Entre numa sala. O agente de IA entra automaticamente e conversa por voz.</p>
        <input placeholder="Seu nome" value={name} onChange={(e) => setName(e.target.value)} required />
        <input placeholder="Sala" value={room} onChange={(e) => setRoom(e.target.value)} required />
        <input
          type="password"
          placeholder="Código de acesso"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
        />
        <button disabled={loading}>{loading ? "Entrando..." : "Entrar"}</button>
        {error && <span className="error">{error}</span>}
      </form>
    </main>
  );
}
