module.exports = {
  apps: [
    {
      name: "argon-api",
      // Run bun directly: pm2 loads a script through its own wrapper, so Bun would not
      // auto-serve the `export default { port, fetch }` in dist/index.js (it only does that for the entry file).
      script: "bun",
      args: "dist/index.js",
      interpreter: "none",
      exec_mode: "fork", // pm2 cluster mode needs node; run several instances behind a reverse proxy instead
      cwd: __dirname, // bun looks for .env files in the working directory
      env: {
        NODE_ENV: "production", // makes bun load .env.production
        PORT: 3001,
      },
      max_memory_restart: "500M",
      listen_timeout: 5000,
      kill_timeout: 3000,
    },
  ],
};
