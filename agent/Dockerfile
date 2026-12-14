FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 PYTHONUNBUFFERED=1
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY agent.py ./
RUN useradd -m agent && chown -R agent /app
USER agent
CMD ["uv", "run", "--no-sync", "agent.py", "start"]
