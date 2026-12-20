# Transaction processor

Background worker that checks the wallet database every 10 seconds for `pending` transactions and handles each one. It shares the `wallet-backend` database and has no web address of its own.

> Read [Known problems](#known-problems) before running this against real data.

## What it does

The delivery type is worked out from the transaction's `extra_data`:

| Type | Chosen when `extra_data` has | Action |
|---|---|---|
| `wave` | `delivery_type: "wave"`, `wave_ref`, `wave_transfer_id` or `has_wave` | Sends the payout to Wave |
| `agent_pickup` | `delivery_type: "agent_pickup"`, `pickup_code` or `agent` | Records the pickup details |
| `wallet` | none of these | Records it only |

Each one adds a row to `ReceivedTrans` and sets the transaction to `completed`. On an error, the transaction becomes `failed` with the reason in `processor_error`. Failed transactions are not retried or refunded.

Rows are locked while in use, so several copies can run at once.

## Run it

**With Docker,** from the `wallet-mobilenext` folder, with the API running. This applies the migrations, then starts the worker and the web version of the app:

```sh
docker compose --profile processor up --build
```

It uses the local PostgreSQL from `wallet-backend` unless `PROCESSOR_DATABASE_URL` is set in `wallet-mobilenext/.env`. **If the API uses Supabase, set it to the same Supabase database,** or the processor will watch the wrong one. Keep the processor off for real data until the problems below are fixed.

**Without Docker,** from this folder, with Node.js 22. The API must have started at least once, because it creates the tables the migrations need:

```sh
cp .env.example .env
npm ci
npm run migrate
npm start          # or: npm run dev, to restart on changes
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | none, required | Same database as the API, but starting `postgresql://` without `+asyncpg`. For Supabase, add `?sslmode=no-verify`. In Docker, set `PROCESSOR_DATABASE_URL` instead. |
| `WAVE_API_KEY` | none | Wave payout key. There is no simulation mode: without a valid key, payouts fail. |
| `WAVE_API_BASE_URL` | `https://api.wave.com/v1` | Wave address |
| `POLL_INTERVAL_MS` | `10000` | Time between checks |
| `BATCH_SIZE` | `50` | Transactions per check |

## Migrations

`npm run migrate` applies new `.sql` files from `migrations/` in name order and records them in `schema_migrations`. They create `ReceivedTrans` and add `transactions.processor_error`. They are separate from the backend's Alembic migrations.

## Known problems

- **Wave transfers are marked completed but never paid.** `POST /transfer/wave` in the API saves none of the fields in the table above, so its transfers are treated as `wallet`. The sender has already been debited. Fix this by having the API save `delivery_type: "wave"`, together with the next problem.
- **Wave would be sent the wrong amount.** The processor uses the amount and currency the sender paid, before fees and conversion. The correct values are `received_amount` and `recv_currency` in `extra_data`.
- **Other pending transactions are completed early.** Every `pending` row is picked up, whatever its type. ACH payments are marked `completed` before the bank confirms them, and cash pickups before the cash is collected.
