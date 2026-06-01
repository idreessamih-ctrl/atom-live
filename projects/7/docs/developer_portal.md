# Developer Portal – Task Planner API

## Overview

Welcome to the Task Planner API. This guide will help you set up a local development environment, understand the project structure, and start contributing.

---

## Prerequisites

- **Git** (v2.30+)
- **Node.js** (v18 LTS or v20 LTS)
- **npm** (v9+) or **yarn** (v1.22+)
- **Docker** (v24+) and **Docker Compose** (v2.20+)
- **PostgreSQL** (v16) – only if not using Docker
- **Postman** or **curl** for API testing

---

## Local Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/your-org/task-planner-api.git
cd task-planner-api
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Environment Variables

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your local values. See **Environment Variables** section below for details.

### Step 4: Start Database

Using Docker (recommended):

```bash
docker-compose up -d db
```

Or if using local PostgreSQL, ensure it's running and create the database:

```bash
createdb task_planner_dev
```

### Step 5: Run Database Migrations

```bash
npm run migrate:up
```

### Step 6: Seed Development Data (Optional)

```bash
npm run seed
```

### Step 7: Start Development Server

```bash
npm run dev
```

Server will start at `http://localhost:3000`.

---

## Environment Variables

Create a `.env` file in the project root with the following variables:

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `NODE_ENV` | Environment mode | `development` | Yes |
| `PORT` | API server port | `3000` | No |
| `HOST` | Server host | `0.0.0.0` | No |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/task_planner_dev` | Yes |
| `JWT_SECRET` | Secret for signing JWT tokens | (none) | Yes |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens | (none) | Yes |
| `JWT_EXPIRES_IN` | Access token expiry | `1h` | No |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token expiry | `30d` | No |
| `REDIS_URL` | Redis connection string (optional) | (none) | No |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window in ms | `60000` | No |
| `RATE_LIMIT_MAX` | Max requests per window | `100` | No |
| `LOG_LEVEL` | Logger level | `debug` | No |
| `CORS_ORIGIN` | Allowed CORS origins | `*` | No |

### Example `.env` file:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://taskplanner:taskplanner123@localhost:5432/task_planner_dev
JWT_SECRET=your-super-secret-key-change-in-production
JWT_REFRESH_SECRET=another-secret-key-for-refresh-tokens
JWT_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=30d
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=100
LOG_LEVEL=debug
CORS_ORIGIN=http://localhost:5173
```

---

## Docker Setup

### Start All Services

```bash
docker-compose up -d
```

This starts:
- **api** – Node.js application (port 3000)
- **db** – PostgreSQL database (port 5432)
- **redis** – Redis cache (port 6379) – optional

### Run Migrations Inside Docker

```bash
docker-compose exec api npm run migrate:up
```

### View Logs

```bash
docker-compose logs -f api
```

---

## Project Structure

```
task-planner-api/
├── src/
│   ├── config/           # Environment config
│   ├── controllers/      # Route handlers
│   ├── middleware/        # Express middleware
│   ├── models/           # Database models
│   ├── routes/           # API route definitions
│   ├── services/         # Business logic
│   ├── validators/       # Request validation schemas
│   ├── utils/            # Helper functions
│   └── app.js            # Express app setup
├── migrations/           # Database migration files
├── seeds/                # Seed data
├── tests/                # Test files
├── docs/                 # Documentation
├── docker-compose.yml    # Docker services
├── Dockerfile            # API container
├── .env.example          # Environment template
├── package.json
└── README.md
```

---

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm start` | Start production server |
| `npm test` | Run all tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Lint code with ESLint |
| `npm run format` | Format code with Prettier |
| `npm run migrate:up` | Run pending migrations |
| `npm run migrate:down` | Rollback last migration |
| `npm run seed` | Seed database with sample data |
| `npm run build` | Build for production |

---

## API Testing

### Using curl

```bash
# Register a user
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!","name":"Test User"}'

# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'

# Create a project (with token)
curl -X POST http://localhost:3000/api/v1/projects \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"My Project","description":"Test project"}'
```

### Using Postman

Import the Postman collection from `docs/postman_collection.json` (if available).

---

## Database

### Connection Details (Docker)

- **Host:** localhost
- **Port:** 5432
- **Database:** task_planner_dev
- **User:** taskplanner
- **Password:** taskplanner123

### Migration Commands

```bash
# Create a new migration
npm run migrate:create --name=add_task_due_date

# Run all pending migrations
npm run migrate:up

# Rollback last migration
npm run migrate:down

# Rollback all migrations
npm run migrate:reset
```

---

## Troubleshooting

### Port Already in Use

If port 3000 is occupied:

```bash
# Kill process on port 3000 (Linux/Mac)
lsof -ti:3000 | xargs kill -9

# Or change port in .env
PORT=3001
```

### Database Connection Refused

Ensure PostgreSQL is running:

```bash
# Check Docker containers
docker ps

# Start database container
docker-compose up -d db
```

### Migration Errors

```bash
# Reset database
npm run migrate:reset

# Then run migrations again
npm run migrate:up
```

---

## Getting Help

- **Issues:** GitHub Issues
- **Slack:** #task-planner-dev channel
- **Email:** dev-support@taskplanner.com

---

## Deployment Checklist

1. Set `NODE_ENV=production`
2. Generate strong `JWT_SECRET` and `JWT_REFRESH_SECRET`
3. Use managed PostgreSQL (AWS RDS, DigitalOcean Managed DB)
4. Set up Redis for session caching (optional)
5. Configure CORS to allow only your frontend domain
6. Enable HTTPS
7. Set up monitoring (Sentry, Datadog)
8. Configure CI/CD pipeline
9. Run database migrations as part of deployment
10. Verify rate limiting and security headers