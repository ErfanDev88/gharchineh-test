module.exports = { apps: [
  { name: 'api', cwd: './backend', script: 'dist/main.js', instances: 2, exec_mode: 'cluster', max_memory_restart: '600M',
    env: { NODE_ENV: 'production', TRUST_PROXY: '1' } },
  { name: 'web', cwd: './frontend', script: 'node_modules/next/dist/bin/next', args: 'start -p 3000', max_memory_restart: '600M',
    env: { NODE_ENV: 'production' } },
] };
