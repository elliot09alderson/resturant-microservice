// The browser only talks to Next.js, which forwards /api to the API gateway.
const gateway = process.env.API_GATEWAY_URL || 'http://127.0.0.1:4000';

export default {
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${gateway}/api/:path*` }];
  },
};
