# MyApp - Production-Grade Node.js Application

## Overview

MyApp is a robust, scalable Node.js application designed for modern cloud-native deployments. This repository contains the complete source code, infrastructure-as-code configurations, and comprehensive documentation for deploying and operating the application in production environments.

### Key Features

- **Containerized Architecture**: Fully Dockerized with multi-stage builds for optimal image size and security.
- **Microservices-Ready**: Designed with a modular structure that can be easily split into microservices.
- **Comprehensive Observability**: Integrated with Prometheus metrics, structured logging, and health checks.
- **CI/CD Pipeline**: Automated testing, building, and deployment via GitHub Actions.
- **Security-First**: Non-root user execution, dependency scanning, and secret management.
- **Scalable**: Horizontal scaling support via Docker Compose and orchestration tools.

## Architecture

### High-Level Architecture Diagram

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Client    │────▶│   Nginx     │────▶│   Node.js   │
└─────────────┘     │   Proxy     │     │   App       │
                    │ (Port 80)   │     │ (Port 3000) │
                    └─────────────┘     └──────┬──────┘
                                               │
                                    ┌──────────┴──────────┐
                                    │                     │
                              ┌─────▼─────┐         ┌─────▼─────┐
                              │ PostgreSQL│         │   Redis   │
                              │ (Port 5432)│         │ (Port 6379)│
                              └───────────┘         └───────────┘
```

### Component Breakdown

1. **Nginx Reverse Proxy**: Acts as the entry point for all HTTP traffic. Handles SSL termination, load balancing, and serves static files directly.
2. **Node.js Application**: The core business logic, API endpoints, and background job processing.
3. **PostgreSQL Database**: Primary data store for relational data.
4. **Redis Cache**: In-memory data store for caching, session management, and rate limiting.

## Deployment Instructions

### Prerequisites

- Docker Engine 24.0+
- Docker Compose 2.20+
- Git
- A server with at least 2GB RAM and 20GB disk space

### Quick Start

1. **Clone the repository**:
   ```bash
   git clone https://github.com/your-org/myapp.git
   cd myapp
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   # Edit .env with your specific values
   vim .env
   ```

3. **Deploy the stack**:
   ```bash
   ./deploy.sh
   ```

4. **Verify the deployment**:
   ```bash
   curl http://localhost:80/health
   ```

### Manual Deployment

1. **Build the Docker image**:
   ```bash
   docker build -t myapp:latest .
   ```

2. **Start the stack**:
   ```bash
   docker-compose up -d
   ```

3. **Run database migrations**:
   ```bash
   docker-compose exec app npm run migrate
   ```

4. **View logs**:
   ```bash
   docker-compose logs -f app
   ```

## CI/CD Pipeline

The CI/CD pipeline is defined in `.github/workflows/ci.yml` and consists of the following jobs:

### Pipeline Stages

1. **Lint**: Runs ESLint and Prettier checks across multiple Node.js versions.
2. **Test**: Executes unit and integration tests with real PostgreSQL and Redis services.
3. **Build**: Compiles the application and archives the build artifacts.
4. **Docker Push**: Builds and pushes the Docker image to GitHub Container Registry.
5. **Deploy**: Automatically deploys to production via SSH.

### Pipeline Triggers

- **Push to `main`**: Full pipeline (lint → test → build → docker-push → deploy)
- **Push to `develop`**: Lint → test → build
- **Pull Request to `main`**: Lint → test → build

### Environment Secrets

The following secrets must be configured in the GitHub repository:

| Secret Name | Description |
|-------------|-------------|
| `DEPLOY_HOST` | Production server hostname/IP |
| `DEPLOY_USER` | SSH username for deployment |
| `DEPLOY_SSH_KEY` | Private SSH key for authentication |
| `DEPLOY_PORT` | SSH port (default: 22) |
| `GITHUB_TOKEN` | Automatically provided by GitHub |

## Project Structure

```
myapp/
├── .github/
│   └── workflows/
│       └── ci.yml              # CI/CD pipeline configuration
├── docs/
│   └── devops_runbook.md       # Operations runbook
├── src/
│   ├── controllers/            # Route handlers
│   ├── models/                 # Database models
│   ├── services/               # Business logic
│   ├── middleware/              # Express middleware
│   ├── utils/                  # Utility functions
│   └── server.js               # Application entry point
├── tests/
│   ├── unit/                   # Unit tests
│   └── integration/            # Integration tests
├── .env.example                # Environment variable template
├── .gitignore
├── deploy.sh                   # Deployment script
├── docker-compose.yml          # Multi-container setup
├── Dockerfile                  # Production build instructions
├── nginx.conf                  # Nginx reverse proxy configuration
├── package.json
├── prometheus.yml              # Metrics collection configuration
└── README.md                   # This file
```

## Monitoring and Observability

### Health Checks

The application exposes a `/health` endpoint that returns the status of the application and its dependencies:

```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00Z",
  "dependencies": {
    "database": "connected",
    "redis": "connected"
  }
}
```

### Metrics

Prometheus metrics are exposed at `/metrics` and include:

- HTTP request duration and count
- Database query latency
- Cache hit/miss ratios
- Memory and CPU usage
- Active connections

### Logging

Structured JSON logging is implemented using Winston. Logs are output to stdout and can be collected by any log aggregation system (ELK, Datadog, etc.).

## Security

### Best Practices

1. **Non-Root User**: The application runs as a non-root user inside the container.
2. **Secret Management**: All secrets are passed via environment variables, never hardcoded.
3. **Dependency Scanning**: Dependencies are scanned for vulnerabilities in the CI pipeline.
4. **Rate Limiting**: API endpoints are protected against abuse.
5. **CORS Configuration**: Strict origin validation for API requests.

### Vulnerability Disclosure

If you discover a security vulnerability, please report it to security@yourdomain.com. Do not create a public GitHub issue.

## Troubleshooting

### Common Issues

**Issue**: Application fails to start with database connection error.
**Solution**: Ensure the database service is healthy and the environment variables are correctly configured.

**Issue**: Docker build fails with memory error.
**Solution**: Increase Docker's memory limit in Docker Desktop settings or add `--memory=2g` to the build command.

**Issue**: Port 80 is already in use.
**Solution**: Change the host port in `docker-compose.yml` or stop the conflicting service.

## Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support, please open an issue in the GitHub repository or contact the DevOps team at devops@yourdomain.com.