# ------------------------------------------------------------------------------
# Production Dockerfile for Kixora LangGraph + FastMCP AI Agent Service
# ------------------------------------------------------------------------------
FROM python:3.11-slim AS runner

# Prevent Python from writing .pyc files and enable unbuffered logging
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PYTHONPATH=/app

WORKDIR /app

# Create dedicated non-root user
RUN groupadd -r appuser && useradd -r -g appuser -d /app -s /sbin/nologin appuser

# Install Python requirements
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy application source code
COPY --chown=appuser:appuser . ./

# Ensure data directory is writable by appuser for ChromaDB, checkpoints, and analytics SQLite
RUN mkdir -p /app/data && chown -R appuser:appuser /app/data

USER appuser

EXPOSE 8001

# Liveness probe calling unauthenticated /healthz using Python stdlib (zero curl dependency)
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8001/healthz', timeout=3)" || exit 1

# IMPORTANT ARCHITECTURAL NOTE:
# We explicitly set --workers 1. The LangGraph agent relies on in-process per-thread
# asyncio.Lock instances and file-backed SQLite (checkpoints.db & analytics.db).
# Running with >1 workers across multiple OS processes would break asyncio.Lock thread isolation
# and increase SQLite busy contention. Horizontal scaling should be done at container/pod level.
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
