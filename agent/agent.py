"""AI agent that joins the call as a participant (LiveKit Agents)."""

import os
from datetime import datetime

from dotenv import load_dotenv
from livekit import agents
from livekit.agents import Agent, AgentServer, AgentSession, RunContext, function_tool, room_io
from livekit.plugins import google, openai, silero

load_dotenv()


class Assistente(Agent):
    def __init__(self) -> None:
        super().__init__(
            instructions=(
                "Você é um assistente de IA numa videochamada. Fale em português do Brasil, "
                "com frases curtas e naturais, como numa conversa. Não use listas nem markdown. "
                "Você consegue ver a câmera e a tela compartilhada da pessoa: quando ela "
                "compartilhar a tela, use o que está visível para ajudar e responda sobre ela."
            ),
        )

    # Tools are plain functions the LLM can decide to call.
    @function_tool
    async def hora_atual(self, context: RunContext) -> str:
        """Diz a data e a hora atuais. Use quando perguntarem que horas são."""
        return datetime.now().strftime("%d/%m/%Y %H:%M")


server = AgentServer()


# agent_name must match LIVEKIT_AGENT_NAME of the Next.js app (the token asks for this agent).
@server.rtc_session(agent_name="assistente")
async def entrypoint(ctx: agents.JobContext) -> None:
    if os.getenv("OPENAI_API_KEY"):
        # classic pipeline: speech-to-text -> LLM -> text-to-speech
        session = AgentSession(
            vad=silero.VAD.load(),  # detects when someone is talking
            stt=openai.STT(model="gpt-4o-mini-transcribe", language="pt"),
            llm=openai.LLM(model="gpt-4.1-mini"),
            tts=openai.TTS(model="gpt-4o-mini-tts", voice="alloy"),
        )
    else:
        # Gemini Live: one realtime model hears and speaks (needs GOOGLE_API_KEY)
        session = AgentSession(
            llm=google.realtime.RealtimeModel(
                model="gemini-2.5-flash-native-audio-preview-12-2025",
                voice="Puck",
                language="pt-BR",
            ),
        )
    await session.start(
        room=ctx.room,
        agent=Assistente(),
        # video_input=True sends the user's camera and shared screen to the model
        room_options=room_io.RoomOptions(video_input=True),
    )
    await session.generate_reply(instructions="Cumprimente a pessoa e pergunte como pode ajudar.")


if __name__ == "__main__":
    agents.cli.run_app(server)
