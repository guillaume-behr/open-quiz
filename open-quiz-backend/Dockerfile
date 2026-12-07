# Base images are pinned by version and digest so a rebuild is reproducible;
# Dependabot proposes the updates (.github/dependabot.yml).
FROM ghcr.io/astral-sh/uv:0.13.10@sha256:a3ea1357342c1a4bf9a0c53a3deb1b55379aefa037338d8113d5771efa01774f AS uv

# The dependencies are installed in a build stage: uv, a package manager, has
# no place in the image that runs in production.
FROM python:3.14.10-slim@sha256:f57c4c23b985d95deea5bc5249e2f9c8a512b4cc9d5d3fd31900cbd2f5f0a604 AS build

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /app

COPY --from=uv /uv /bin/
COPY pyproject.toml uv.lock README.md ./
RUN uv sync --frozen --no-dev --no-install-project


FROM python:3.14.10-slim@sha256:f57c4c23b985d95deea5bc5249e2f9c8a512b4cc9d5d3fd31900cbd2f5f0a604

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# The API runs from the virtual environment uv built: pip, and the copies of
# urllib3, msgpack and setuptools it vendors, are never used at runtime.
# Debian security updates published since the base image was built (zlib
# had two HIGH fixes the image scan reported); then no package lists left.
# A new SECURITY_UPDATES value reruns this step instead of reusing a cached
# layer: CI passes the date, so its scan sees the current updates.
ARG SECURITY_UPDATES
RUN apt-get update \
    && apt-get upgrade --yes --no-install-recommends \
    && rm -rf /var/lib/apt/lists/* \
    && python -m pip uninstall --yes pip

WORKDIR /app

# The same base image and path as the build stage: the virtual environment's
# scripts point at /app/.venv/bin/python, itself a link to the base's Python.
COPY --from=build /app/.venv ./.venv
# app/core/config.py reads the version from pyproject.toml.
COPY pyproject.toml ./
COPY app ./app
COPY migrations ./migrations
COPY alembic.ini main.py ./
COPY scripts ./scripts

USER 10001:10001

EXPOSE 8000

# uvicorn trusts X-Forwarded-* headers from these addresses only: the
# frontend proxy of docker-compose.yml by default, which passes its own.
ENV FORWARDED_ALLOW_IPS=172.28.0.2,127.0.0.1
# Uvicorn reads its worker count from WEB_CONCURRENCY. Live updates reach the
# sockets of every worker through PostgreSQL (app/live/relay.py).
ENV WEB_CONCURRENCY=1
# --no-access-log: Uvicorn would log each client's address; app/core/access_log.py
# logs every request instead, without any.
CMD ["/app/.venv/bin/uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--no-access-log", "--limit-concurrency", "1024", "--backlog", "2048", "--ws-max-size", "4096", "--ws-max-queue", "1", "--ws-per-message-deflate", "false", "--timeout-keep-alive", "5"]
