/** @type {import('next').NextConfig} */
const nextConfig = {};
const nextConfig = {
  experimental: {
    // Keep Windows server builds deterministic and avoid static generation worker crashes.
    cpus: 1,
    workerThreads: false
  }
};

module.exports = nextConfig;
