module.exports = {
  apps: [
    {
      name: "argaon-api",
      script: "dist/index.js",
      instances: "max",          // or a number like 2, 4
      exec_mode: "cluster",
      env: {
        NODE_ENV: "production",
        PORT: 3001
      },
      max_memory_restart: "500M",
      listen_timeout: 5000,
      kill_timeout: 3000
    }
  ]
};
