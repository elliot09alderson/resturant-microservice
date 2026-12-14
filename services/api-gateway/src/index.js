import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { errorHandlers } from '@restaurant/shared';

const services = {
  restaurant: process.env.RESTAURANT_SERVICE_URL || 'http://127.0.0.1:4001',
  order: process.env.ORDER_SERVICE_URL || 'http://127.0.0.1:4002',
  notification: process.env.NOTIFICATION_SERVICE_URL || 'http://127.0.0.1:4003',
};

const app = express();

app.get('/health', async (req, res) => {
  const entries = await Promise.all(
    Object.entries(services).map(async ([name, url]) => {
      try {
        const response = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
        return [name, await response.json()];
      } catch {
        return [name, { ok: false }];
      }
    }),
  );
  res.json(Object.fromEntries(entries));
});

// Item validation is for the order service only, not for clients.
app.use('/api/restaurants/:id/validate', (req, res) => res.status(404).json({ error: 'Not found' }));

function forward(path, target) {
  app.use(
    createProxyMiddleware({
      target,
      pathFilter: (pathname) => pathname === path || pathname.startsWith(`${path}/`),
      pathRewrite: { '^/api': '' },
      proxyTimeout: 10000,
      on: {
        error: (err, req, res) => {
          res.writeHead(502, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'Service unavailable' }));
        },
      },
    }),
  );
}

forward('/api/restaurants', services.restaurant);
forward('/api/orders', services.order);
forward('/api/notifications', services.notification);

errorHandlers(app);

const port = Number(process.env.GATEWAY_PORT) || 4000;
app.listen(port, () => console.log(`api-gateway on :${port}`));
