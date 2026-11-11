# Relay — Real-time messaging

A responsive one-to-one messaging app built from the supplied project description: Node.js, Express, MongoDB, JWT sessions, bcrypt password hashing, and authenticated WebSockets.

## Run the full app

Requirements: Node.js 22.9+ and MongoDB 8 (local, Docker, or a MongoDB Atlas connection).

```sh
npm install
cp .env.example .env
```

Set `JWT_SECRET` in `.env` to a random secret. Generate one with:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Set `MONGODB_URI` to your MongoDB connection string. If Docker is installed, the included local database can be started with:

```sh
docker compose up -d
```

Then run:

```sh
npm start
```

Open http://localhost:3000. Register an account, then open a separate browser profile/private window and register another account. Use **+** to find the other person and begin a conversation. Messages appear immediately in the other session and remain in MongoDB after restarting. Both clients must use the exact `APP_ORIGIN` hostname; do not mix localhost and 127.0.0.1.

## Included

- Registration and login with bcrypt cost 12 and JWTs in HttpOnly, SameSite cookies.
- One-to-one messaging, persisted history with indexed cursor pagination, and authenticated WebSocket delivery.
- Online presence, typing indicators, automatic reconnect, conversation search, and loaded-message search.
- Responsive layout, keyboard sending, draft preservation between chats, and mobile navigation.
- Server-side validation, origin checks, request rate limits, bounded payloads, and a Content Security Policy.
- A clearly labeled offline demo with fictional contacts and browser-local messages. The demo never pretends to authenticate or contact real people.

## Preview without dependencies

Open the sibling `Relay-preview.html` in a browser. It is self-contained and needs no server. Demo messages are stored in browser local storage where available. It does not support real accounts or cross-device delivery.

To rebuild the static demo:

```sh
npm run build
node scripts/standalone.js
```

`dist/` is the deployable static demo. The full app runs from `server/index.js` and serves `public/`; it must be deployed to a Node-compatible host with MongoDB. Sites hosting is configured for the static demo only.

## Tests and verification

```sh
npm test
```

The integration test exercises registration, password hashing, session login, invalid credentials, cross-origin rejection, message validation, private history isolation, and real WebSocket delivery. It uses an in-memory store double; MongoDB itself needs an integration environment.

During creation, JavaScript syntax checks, static builds, and three offline frontend behavior tests passed (`npm run test:offline`). These tests use DOM stubs to check conversation selection, search, sending, persistence, draft preservation, and HTML escaping; they are not visual browser tests. Dependency installation and local server startup were blocked by the execution environment's network restrictions. The integration suite and browser rendering have not been verified in that environment. Neither MongoDB nor Docker was installed there.

## API

| Method | Endpoint | Behavior |
| --- | --- | --- |
| POST | `/api/auth/register` | `{name,email,password}` creates account and session |
| POST | `/api/auth/login` | `{email,password}` starts session |
| POST | `/api/auth/logout` | Clears session cookie and closes its sockets |
| GET | `/api/me` | Current user |
| GET | `/api/users` | Registered people and latest conversation previews |
| GET | `/api/messages/:userId` | Up to 50 messages, oldest to newest |
| POST | `/api/messages/:userId` | `{text}` persists and broadcasts a message |
| GET/Upgrade | `/ws` | Authenticated real-time events |

History uses `before` (ISO date) and `beforeId` (message ID) together, from the oldest loaded message. The conversation ID is always computed using the signed-in user, preventing access to someone else's conversations. WebSocket events are `message`, `presence`, and `typing`.

## Deployment notes

Use HTTPS, `NODE_ENV=production`, a strong secret, and an exact `APP_ORIGIN` on a Node host. The server binds to loopback for a reverse proxy. Keep database credentials in environment variables. A single Node process owns presence and delivery; multiple instances need a shared event bus. JWTs expire after one day; logout clears the browser cookie, but there is no server-side revocation list. Account verification, password recovery, attachments, read receipts, end-to-end encryption, and horizontal scaling are outside this implementation. A check mark means saved, not read.
