<p align="center"><img src="banner.svg" alt="JobTrail banner" width="100%"></p>

# JobTrail

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white) ![Auth](https://img.shields.io/badge/Auth-JWT-orange) ![Tests](https://img.shields.io/badge/Tests-Vitest%20%2B%20Supertest-6E9F18?logo=vitest&logoColor=white) ![License](https://img.shields.io/badge/License-MIT-green)
[![CI](https://github.com/devrajraisal/job-application-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/devrajraisal/job-application-tracker/actions/workflows/ci.yml)

A full stack job application tracker. Create an account, log every application you send, move it through wishlist, applied, interview, offer, and rejected, and see how your search is going.

It is a portfolio project that covers the whole stack: a React front end, an Express API, a SQLite database, and token based authentication.


## Why I built this

I was applying to many roles myself and losing track in spreadsheets and inbox threads. JobTrail is the tracker I needed, so I built it properly, with accounts, an API and a real database.

## Features

- Sign up and sign in with email and password
- Add, edit, and delete applications with company, role, status, location, job link, date, and notes
- Change the status of an application directly from its card
- Search by company or role and filter by status
- Summary with total applications, interviews, offers, and response rate
- Every user only sees their own data

## Tech stack

| Part | Tools |
| --- | --- |
| Front end | React 19, React Router, Vite |
| API | Node.js 22, Express 5 |
| Database | SQLite through better-sqlite3 |
| Auth | JSON Web Tokens, bcrypt password hashing |
| Validation | Zod |
| Security | Helmet headers, rate limiting on sign in and sign up |
| Tests | Vitest, Supertest, Testing Library |
| CI | GitHub Actions: lint, test, build |

## Getting started

You need Node.js 22 or newer.

```bash
git clone https://github.com/devrajraisal/job-application-tracker.git
cd job-application-tracker
npm install
cp .env.example .env
npm run dev
```

This starts the API on http://localhost:3001 and the React app on http://localhost:5173. Open the React address and create an account. The database file is created automatically in `server/data`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the API and the React app together |
| `npm test` | Run the API tests and the React tests |
| `npm run lint` | Run the linter |
| `npm run build` | Build the React app into `client/dist` |
| `npm start` | Start the API, which also serves `client/dist` when it exists |

## Running in production

```bash
npm run build
NODE_ENV=production JWT_SECRET=<at least 32 random characters> npm start
```

In production mode the server refuses to start without a strong `JWT_SECRET`, and it serves the built React app, so one process handles everything. If the app runs behind a reverse proxy, set `TRUST_PROXY=1` so the rate limiter sees real client addresses. Keep the `server/data` folder on a persistent disk.

## API

All routes are under `/api`. Everything except health and auth needs an `Authorization: Bearer <token>` header.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Health check |
| POST | `/auth/register` | Create an account and receive a token |
| POST | `/auth/login` | Sign in and receive a token |
| GET | `/auth/me` | Current user |
| GET | `/applications?status=&q=` | List applications, with optional filters |
| GET | `/applications/stats` | Counts by status and response rate |
| POST | `/applications` | Create an application |
| GET | `/applications/:id` | Read one application |
| PATCH | `/applications/:id` | Update some fields |
| DELETE | `/applications/:id` | Delete an application |

Errors return JSON such as `{ "error": "Validation failed", "details": [{ "field": "company", "message": "Company is required" }] }`.

## Project structure

```
server/
  src/
    routes/       Auth and application routes
    middleware/   Token checking
    app.js        App factory used by the server and the tests
    db.js         Database setup and schema
    schemas.js    Input validation rules
  test/           API tests
client/
  src/
    api/          Fetch wrapper and error handling
    auth/         Auth context and provider
    components/   Cards, forms, and summary
    pages/        Sign in, sign up, and dashboard
    test/         A small fake API used by the UI tests
```

## Security decisions

- **Passwords** are hashed with bcrypt and never returned by the API. Passwords longer than 72 bytes are rejected, because bcrypt would otherwise cut them silently.
- **Sign in errors** are the same for a wrong password and an unknown email, and both take a similar time to answer.
- **Data isolation.** Every database query includes the user id, so one user cannot read, change, or delete another user's applications. Tests cover this.
- **SQL injection.** All queries use parameters. The only dynamic part of an update is built from a fixed list of column names. Search text has its wildcard characters escaped.
- **Input validation.** Zod checks every request. Unknown fields are dropped, so a client cannot set fields such as `userId`.
- **Links.** Only `http` and `https` job links are accepted, and the front end checks again before it renders a link, so `javascript:` links cannot be saved or clicked.
- **Tokens** use a fixed algorithm (HS256), expire after 7 days, and the user is loaded on every request, so a deleted account loses access at once.
- **Production safety.** The server will not start in production without a strong `JWT_SECRET`.

## Known limits

These are deliberate choices for a small project, and each has a clear next step.

- The token is kept in `localStorage`, so a cross site scripting bug could expose it. A stricter setup would use an `HttpOnly` cookie with CSRF protection.
- SQLite is a single file database. It is a good fit for one server, and a move to PostgreSQL would be the next step for several servers.
- There is no email verification and no password reset.
- The API has been tested with automated tests and by running the real server, but this repository does not include a live deployment.

## License

MIT. See the `LICENSE` file.

---

**More of my work:** [Orbixedge CRM](https://orbixedge.com/products/crm) · [ShopEase](https://github.com/devrajraisal/react-ecommerce-platform) · [JobTrail](https://github.com/devrajraisal/job-application-tracker) · [CampaignHQ](https://github.com/devrajraisal/campaignhq) · [TaskFlow](https://github.com/devrajraisal/kanban-task-manager) · [WeatherNow](https://github.com/devrajraisal/weather-dashboard-react)

---

**Built by [Devraj Raisal](https://devrajraisal.dev)** — Frontend Developer & React Specialist
[LinkedIn](https://www.linkedin.com/in/devraj-raisal-208b53288) · [GitHub](https://github.com/devrajraisal) · [Portfolio](https://devrajraisal.dev)

