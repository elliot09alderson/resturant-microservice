# Restaurant ordering microservices

```
Next.js client (:3000)
      | HTTP
API gateway (:4000)
      |-- restaurant-service (:4001) -> restaurant_db
      |-- order-service (:4002) ------> order_db
      |        |  REST: validate menu items -> restaurant-service
      |        '- publishes ORDER_CREATED / ORDER_STATUS_CHANGE -> RabbitMQ
      '-- notification-service (:4003) -> notification_db
               '- consumes from RabbitMQ
```

## Run

Needs Node 22+ and Docker.

```
npm install
copy .env.example .env      # first time only
npm run infra               # RabbitMQ and MailHog
npm run seed                # sample restaurants and menu
npm run dev                 # gateway, services and client
npm run test:e2e            # with everything running; creates test orders
```

Open http://localhost:3000. RabbitMQ console: http://localhost:15672 (guest / guest).

## MongoDB Atlas

Set `MONGO_URI` in `.env` to the cluster connection string, then run `npm run seed`
and restart. Each service selects its own database on that cluster. Add your IP
address under Network Access in Atlas. `.env` is git-ignored.

## How it behaves

- Prices come from the restaurant service, not the client.
- `POST /orders` accepts an `Idempotency-Key` header, so retries create one order.
- Events are saved with the order and published afterwards, so they survive a
  RabbitMQ outage.
- Duplicate deliveries are recorded once. A send that fails is retried once, then
  moved to the `notification.orders.dead` queue.
- Notifications are emailed when the `SMTP_*` values in `.env` are set, and only
  logged otherwise. Restart after changing `.env`. No SMS provider is connected.

## Not included

Login and authorisation: anyone who can reach the gateway can list orders and
change their status. Add this before deploying.
