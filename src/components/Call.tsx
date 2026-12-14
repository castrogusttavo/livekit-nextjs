"use client";

import {
  BarVisualizer,
  ControlBar,
  GridLayout,
  LiveKitRoom,
  ParticipantTile,
  RoomAudioRenderer,
  useLocalParticipant,
  useTracks,
  useTranscriptions,
  useVoiceAssistant,
} from "@livekit/components-react";
import { Track } from "livekit-client";
import { useEffect, useRef } from "react";

type Props = { token: string; serverUrl: string; onLeave: () => void };

// LiveKitRoom connects to the room and gives context to every hook below.
export function Call({ token, serverUrl, onLeave }: Props) {
  return (
    <LiveKitRoom
      className="call"
      data-lk-theme="default"
      token={token}
      serverUrl={serverUrl}
      connect
      audio
      video
      onDisconnected={onLeave}
    >
      <div className="call-main">
        <Videos />
        <ControlBar controls={{ screenShare: true, chat: false }} />
      </div>
      <aside className="side">
        <AgentPanel />
        <Transcript />
      </aside>
      {/* plays the audio of everyone, including the agent voice */}
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}

// Our own layout: camera tiles plus any shared screen (the agent has no camera unless you add an avatar).
// The agent receives both the camera and the shared screen as video input.
function Videos() {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false },
  );
  return (
    <GridLayout tracks={tracks}>
      <ParticipantTile />
    </GridLayout>
  );
}

const STATE_LABEL: Record<string, string> = {
  disconnected: "desconectado",
  connecting: "conectando...",
  initializing: "iniciando...",
  listening: "ouvindo",
  thinking: "pensando...",
  speaking: "falando",
  idle: "aguardando",
  pre_connect_buffering: "ouvindo",
  failed: "falhou",
};

function AgentPanel() {
  const { state, audioTrack } = useVoiceAssistant();
  return (
    <div className="agent-box">
      <strong>Assistente de IA</strong>
      <span className="agent-state">{STATE_LABEL[state] ?? state}</span>
      <BarVisualizer className="agent-bars" state={state} trackRef={audioTrack} barCount={7} />
    </div>
  );
}

// Live transcript of what you and the agent say (the agent publishes text streams).
function Transcript() {
  const items = useTranscriptions();
  const { localParticipant } = useLocalParticipant();
  const end = useRef<HTMLDivElement>(null);

  const lastText = items.at(-1)?.text;
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [items.length, lastText]);

  return (
    <div className="transcript">
      {items.map((t) => (
        <div className="msg" key={t.streamInfo.id}>
          <small>{t.participantInfo.identity === localParticipant.identity ? "Você" : "Assistente"}</small>
          {t.text}
        </div>
      ))}
      <div ref={end} />
    </div>
  );
}
