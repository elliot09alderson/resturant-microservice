# Quickbite: restaurant ordering microservices

A food ordering app built with Node.js microservices, RabbitMQ, MongoDB and Next.js.

- [Architecture](#architecture)
- [Requirements](#requirements)
- [Install](#install)
- [Run](#run)
- [Check the emails](#check-the-emails)
- [Test](#test)
- [Configuration](#configuration)
- [API](#api)
- [Troubleshooting](#troubleshooting)

## Architecture

```
Next.js client (:3000)
      | HTTP
API gateway (:4000)
      |-- restaurant-service (:4001) ----> restaurant_db
      |-- order-service (:4002) ---------> order_db
      |        |  REST: validate menu items -> restaurant-service
      |        '- publishes ORDER_CREATED / ORDER_STATUS_CHANGE -> RabbitMQ
      '-- notification-service (:4003) --> notification_db
               |- consumes from RabbitMQ
               '- sends email (MailHog locally)
```

| Folder | What it is |
|---|---|
| `client` | Next.js storefront |
| `services/api-gateway` | Single entry point for the client |
| `services/restaurant-service` | Restaurants, menus, item validation |
| `services/order-service` | Orders, pricing, status changes |
| `services/notification-service` | Order emails |
| `shared` | RabbitMQ and MongoDB helpers used by the services |

## Requirements

| Tool | Version | Check with |
|---|---|---|
| Node.js | 22 or newer | `node -v` |
| npm | comes with Node.js | `npm -v` |
| Docker Desktop | any recent version | `docker -v` |
| MongoDB | an [Atlas](https://www.mongodb.com/atlas) cluster (free tier is enough) | |

Keep ports 3000, 4000-4003, 5672, 15672, 1025 and 8025 free.

## Install

### 1. Get the code

```bash
git clone https://github.com/elliot09alderson/resturant-microservice.git
cd resturant-microservice
npm install
```

One `npm install` in the root installs the client and every service.

### 2. Create the settings file

Windows (PowerShell or Command Prompt):

```powershell
copy .env.example .env
```

macOS or Linux:

```bash
cp .env.example .env
```

### 3. Connect MongoDB

1. In Atlas, create a database user with a strong password.
2. Under **Network Access**, add your IP address.
3. Copy the cluster connection string into `.env`:

```
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/
```

If the password contains characters such as `@`, `:` or `/`, URL-encode them.
All three databases are created on this cluster automatically.

No Atlas account? Run MongoDB in Docker instead, and set
`MONGO_URI=mongodb://127.0.0.1:27017`:

```bash
docker run -d --name quickbite-mongo -p 127.0.0.1:27017:27017 mongo:8
```

`.env` is ignored by git. Never commit it.

## Run

Start Docker Desktop, then:

```bash
npm run infra    # starts RabbitMQ and MailHog
npm run seed     # adds sample restaurants and menus
npm run dev      # starts the gateway, services and client
```

`seed` is only needed the first time, or after changing the sample menu. It is safe
to run again.

| Open | Address |
|---|---|
| Storefront | http://localhost:3000 |
| Email inbox (MailHog) | http://localhost:8025 |
| RabbitMQ console (guest / guest) | http://localhost:15672 |
| Service health | http://localhost:4000/health |

To stop: press `Ctrl+C` in the `npm run dev` terminal, then `docker compose down`.

## Check the emails

1. On http://localhost:3000, add an item to the cart and check out.
2. Open http://localhost:8025 and click **Your order has been placed**.
3. Under **My orders**, click **Mark confirmed** to get a status email.

MailHog catches every message, so nothing reaches a real inbox.

To send real email through Gmail, turn on 2-Step Verification, create an App
Password, and set these in `.env`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=<your gmail address>
SMTP_PASS=<app password>
MAIL_FROM=<your gmail address>
```

Restart `npm run dev` after changing `.env`.

## Test

With the app running and the sample data loaded, in a second terminal:

```bash
npm run test:e2e
```

It places an order, checks validation and status changes, and waits for both
notifications. It leaves test orders (`test@example.com`) in your database.

### Production build of the client

```bash
npm run build -w client
npm start -w client
```

## Configuration

| Variable | Default | Used for |
|---|---|---|
| `MONGO_URI` | `mongodb://127.0.0.1:27018` | MongoDB connection. Set this yourself. |
| `RABBITMQ_URL` | `amqp://guest:guest@127.0.0.1:5672` | Message broker |
| `RESTAURANT_SERVICE_URL` | `http://127.0.0.1:4001` | Order service and gateway |
| `SMTP_HOST`, `SMTP_PORT` | `127.0.0.1`, `1025` in `.env.example` | Mail server. Empty host means log only. |
| `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | empty | Mail login and sender |

## API

All routes go through the gateway at `http://localhost:4000`.

| Method and path | Purpose |
|---|---|
| `GET /api/restaurants` | List restaurants |
| `POST /api/restaurants` | Add a restaurant (`name`, `address`) |
| `GET /api/restaurants/:id/menu` | List a menu |
| `POST /api/restaurants/:id/menu` | Add a menu item (`name`, `price`, `category`, `image`) |
| `GET /api/orders` | Latest 50 orders |
| `GET /api/orders/:id` | One order |
| `GET /api/orders/pricing` | Delivery fee and tax rate |
| `POST /api/orders` | Place an order |
| `PATCH /api/orders/:id/status` | Change status |
| `GET /api/notifications` | Latest 50 notifications |

Order body:

```json
{
  "restaurantId": "<id>",
  "customerName": "Asha Rao",
  "customerEmail": "asha@example.com",
  "delivery": {
    "address": "1 Market Road",
    "city": "Pune",
    "state": "MH",
    "pincode": "411001",
    "phone": "9000000000"
  },
  "items": [{ "menuItemId": "<id>", "quantity": 2 }]
}
```

Status moves `PLACED` → `CONFIRMED` → `PREPARING` → `OUT_FOR_DELIVERY` →
`DELIVERED`. An order can be `CANCELLED` while `PLACED` or `CONFIRMED`.

### How it behaves

- Prices come from the restaurant service, never from the client.
- `POST /api/orders` accepts an `Idempotency-Key` header, so retries create one order.
- Events are saved with the order and published afterwards, so they survive a
  RabbitMQ outage.
- Duplicate deliveries are recorded once. A send that fails is retried once, then
  moved to the `notification.orders.dead` queue.

## Troubleshooting

| Problem | Fix |
|---|---|
| `failed to connect to the docker API` | Start Docker Desktop and wait for it to finish loading. |
| MongoDB connection times out | Add your IP address under Atlas **Network Access**. |
| `bad auth : authentication failed` | Check the user and password in `MONGO_URI`. |
| `EADDRINUSE` on start | An earlier run is still alive. Stop its Node processes. |
| Orders placed but no email | Run `docker compose ps`, then check that only one notification service is running. |
| Menu is empty | Run `npm run seed`. |

## Not included

There is no login or authorisation: anyone who can reach the gateway can list
orders, change their status and edit menus. Add this before deploying. There is
also no payment or SMS provider.
