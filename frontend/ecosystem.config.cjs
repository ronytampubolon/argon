module.exports = {
  apps: [
    {
      name: "argon-app",
      script: "node_modules/next/dist/bin/next",
      args: "start",
      cwd: "./",
      instances: "max",          // or a number (e.g. 2, 4)
      exec_mode: "cluster",
      env: {
        NODE_ENV: "production",
        PORT: 3000
      },
      max_memory_restart: "500M",
      listen_timeout: 10000,
      kill_timeout: 5000,
      autorestart: true,
      watch: false
    }
  ]
};
