module.exports = {
  apps: [
    {
      name: "kixora-backend",
      script: "./dist/server.js",
      // Several instances only with Redis: rate limits and caches must be shared (docs/AUDIT.md D-3)
      instances: process.env.REDIS_URL ? "max" : 1,
      exec_mode: process.env.REDIS_URL ? "cluster" : "fork",
      autorestart: true,
      max_memory_restart: "800M",
      watch: false,
      env: {
        NODE_ENV: "production",
      },
      env_production: {
        NODE_ENV: "production",
      },
      out_file: "./logs/pm2-backend.out.log",
      error_file: "./logs/pm2-backend.err.log",
      merge_logs: true,
    },
    {
      name: "kixora-ai-agent",
      script: ".venv/bin/uvicorn",
      args: "api.main:app --host 127.0.0.1 --port 8001 --workers 1",
      cwd: "./ai-agent",
      // Explicitly 1 instance: preserves in-process asyncio.Lock and SQLite safety
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "700M",
      watch: false,
      env: {
        NODE_ENV: "production",
        PYTHONPATH: ".",
      },
      env_production: {
        NODE_ENV: "production",
        PYTHONPATH: ".",
      },
      out_file: "./logs/pm2-ai-agent.out.log",
      error_file: "./logs/pm2-ai-agent.err.log",
      merge_logs: true,
    },
    {
      name: "kixora-client",
      script: "server.mjs",
      cwd: "./kixora-client",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "500M",
      watch: false,
      env: {
        NODE_ENV: "production",
        PORT: 8080,
      },
      env_production: {
        NODE_ENV: "production",
        PORT: 8080,
      },
      out_file: "./logs/pm2-client.out.log",
      error_file: "./logs/pm2-client.err.log",
      merge_logs: true,
    },
  ],
};
