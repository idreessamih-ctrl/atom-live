# Application Deployment Repository

## Overview

This repository contains a production-ready Node.js application with a complete DevOps infrastructure. It includes Docker containerization, CI/CD pipeline, monitoring setup, and comprehensive deployment scripts. The architecture follows microservices principles with separate containers for the application, database, cache, and reverse proxy.

## Architecture

### System Architecture Diagram

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Client    │────▶│   Nginx      │────▶│  Node.js    │
│  (Browser)  │     │  (Proxy)     │     │  (App)      │
└─────────────┘     └──────────────┘     └──────┬──────┘
                                                 │
                    ┌────────────────────────────┼────────────────────┐
                    │                            │                    │
                    ▼                            ▼                    ▼
            ┌──────────────┐            ┌──────────────┐    ┌──────────────┐
            │  PostgreSQL  │            │    Redis     │    │  Prometheus  │
            │  (Database)  │            │   (Cache)    │    │ (Monitoring) │
            └──────────────┘            └──────────────┘    └──────────────┘
```

### Service Descriptions

1. **Application Service (Node.js)**
   - Runtime: Node.js 20 LTS on Alpine Linux
   - Port: 3000 (internal only)
   - Framework: Express.js (or your chosen framework)
   - Features: RESTful API, authentication, logging, health checks

2. **Database Service (PostgreSQL)**
   - Version: PostgreSQL 16 on Alpine Linux
   - Port: 5432 (internal only)
   - Features: Persistent storage, connection pooling, automated backups

3. **Cache Service (Redis)**
   - Version: Redis 7 on Alpine Linux
   - Port: 6379 (internal only)
   - Features: Session management, API caching, rate limiting

4. **Proxy Service (Nginx)**
   - Version: Nginx 1.25 on Alpine Linux
   - Port: 80 (public)
   - Features: Reverse proxy, load balancing, SSL termination, static file serving

## Prerequisites

### Required Software
- Docker Engine 24.0+
- Docker Compose 2.20+
- Git 2.30+
- Node.js 20.x (for local development)

### System Requirements
- CPU: 2+ cores recommended
- RAM: 2GB+ minimum (4GB+ recommended)
- Disk: 20GB+ free space
- OS: Linux (Ubuntu 22.04+, Debian 12+, or similar)

## Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd <project-directory>
```

### 2. Configure Environment
```bash
# Copy environment template
cp .env.example .env

# Edit .env with your values
nano .env
```

### 3. Start Services
```bash
# Build and start all services
docker-compose up -d

# Check service status
docker-compose ps

# View logs
docker-compose logs -f
```

### 4. Verify Deployment
```bash
# Check application health
curl http://localhost:80/health

# Check database connectivity
docker-compose exec db pg_isready -U app_user

# Check Redis connectivity
docker-compose exec redis redis-cli ping
```

## Development Setup

### Local Development without Docker
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run tests
npm test

# Run linter
npm run lint
```

### Local Development with Docker
```bash
# Build development image
docker-compose -f docker-compose.yml -f docker-compose.dev.yml build

# Start development containers
docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d

# Follow logs
docker-compose -f docker-compose.yml -f docker-compose.dev.yml logs -f
```

## Deployment

### Production Deployment

#### Using Deployment Script
```bash
# Make script executable
chmod +x deploy.sh

# Deploy to production
./deploy.sh --environment production --tag v1.0.0 --registry ghcr.io --username <user> --password <token>
```

#### Manual Deployment
```bash
# Pull latest image
docker pull ghcr.io/<org>/<repo>:latest

# Stop current containers
docker-compose down

# Start new containers
docker-compose up -d

# Verify deployment
curl http://localhost:80/health
```

### Zero-Downtime Deployment
The deployment script supports zero-downtime deployments using container orchestration. The script:
1. Pulls the new image
2. Starts new containers alongside old ones
3. Runs health checks
4. Switches traffic to new containers
5. Stops old containers

## CI/CD Pipeline

### Pipeline Overview

```
┌─────────┐    ┌─────────┐    ┌─────────┐    ┌────────────┐
│  Lint   │───▶│  Test   │───▶│  Build  │───▶│ Docker Push│
└─────────┘    └─────────┘    └─────────┘    └────────────┘
                                                    │
                                                    ▼
                                            ┌────────────┐
                                            │  Deploy    │
                                            └────────────┘
```

### Workflow Triggers
- **Push to main**: Full pipeline (lint → test → build → push → deploy)
- **Push to develop**: Lint → test → build (no push or deploy)
- **Pull request**: Lint → test → build (no push or deploy)
- **Manual trigger**: Full pipeline with parameter selection

### Pipeline Jobs

1. **Lint Job**
   - Runs ESLint and Prettier
   - Ensures code quality standards
   - Timeout: 10 minutes

2. **Test Job**
   - Runs unit and integration tests
   - Uses service containers for PostgreSQL and Redis
   - Generates coverage reports
   - Timeout: 20 minutes

3. **Build Job**
   - Builds application and Docker image
   - Saves image as artifact
   - Timeout: 15 minutes

4. **Docker Push Job**
   - Pushes image to container registry
   - Tags with commit SHA and latest
   - Only runs on main branch pushes

5. **Deploy Job**
   - Deploys to production environment
   - Uses SSH for remote deployment
   - Runs post-deployment checks

## Monitoring and Observability

### Prometheus Metrics
The application exposes metrics at `/metrics` endpoint:
- HTTP request count and latency
- Database connection pool stats
- Memory and CPU usage
- Error rates

### Grafana Dashboards
Pre-configured dashboards for:
- Application performance
- Database metrics
- Cache hit rates
- System resources

### Logging
- Structured JSON logging
- Log rotation and retention
- Centralized log aggregation
- Log levels: error, warn, info, debug

## Security

### Best Practices
1. **Secrets Management**
   - Use environment variables for secrets
   - Rotate secrets regularly
   - Never commit secrets to version control

2. **Network Security**
   - Internal network isolation
   - Only proxy exposed to public
   - Database and Redis not accessible from host

3. **Container Security**
   - Non-root user for application
   - Minimal base images (Alpine)
   - Regular security updates

4. **API Security**
   - JWT authentication
   - Rate limiting
   - Input validation
   - CORS configuration

## Backup and Recovery

### Automated Backups
- Database backups: Daily at 2 AM
- Configuration backups: On every deployment
- Retention: 30 days for database, 7 days for configurations

### Manual Backup
```bash
# Database backup
docker-compose exec db pg_dump -U app_user app_db | gzip > backup_$(date +%Y%m%d).sql.gz

# Configuration backup
tar -czf config_backup_$(date +%Y%m%d).tar.gz .env docker-compose.yml nginx/
```

### Recovery Procedure
1. Stop current containers
2. Restore database from backup
3. Restore configuration files
4. Start containers
5. Verify data integrity

## Troubleshooting

### Common Issues

1. **Container fails to start**
   ```bash
   # Check logs
   docker-compose logs app
   
   # Check configuration
   docker-compose config
   ```

2. **Database connection refused**
   ```bash
   # Check database health
   docker-compose exec db pg_isready
   
   # Verify credentials
   docker-compose exec db psql -U app_user -d app_db -c "SELECT 1"
   ```

3. **High memory usage**
   ```bash
   # Check resource usage
   docker stats
   
   # Adjust limits in docker-compose.yml
   ```

## Performance Tuning

### Application
- Connection pooling for database
- Redis caching for frequent queries
- Compression for API responses
- Static file serving via Nginx

### Database
- Proper indexing
- Query optimization
- Connection pool sizing
- Vacuum and analyze schedules

### Cache
- Appropriate eviction policies
- Cache warming strategies
- TTL optimization

## Scaling

### Horizontal Scaling
```bash
# Scale application instances
docker-compose up -d --scale app=3

# Update Nginx configuration for load balancing
```

### Vertical Scaling
- Adjust resource limits in docker-compose.yml
- Increase database resources
- Optimize Redis memory allocation

## Maintenance

### Regular Tasks
- [ ] Daily: Check logs for errors
- [ ] Weekly: Review performance metrics
- [ ] Monthly: Update dependencies
- [ ] Quarterly: Security audit

### Update Procedure
1. Backup database and configuration
2. Pull latest changes
3. Build new images
4. Run migrations
5. Deploy with zero-downtime
6. Verify functionality

## Support

### Resources
- Documentation: `/docs` directory
- Runbook: `/docs/devops_runbook.md`
- API Docs: `https://<host>/api-docs`
- Monitoring: `https://<host>/grafana`

### Contact
- DevOps Team: devops@example.com
- On-call: +1-555-0123
- Slack: #devops-channel

## License

This project is licensed under the MIT License. See LICENSE file for details.

## Contributing

Please read CONTRIBUTING.md for details on our code of conduct and the process for submitting pull requests.

## Changelog

### v1.0.0 (2024-01-01)
- Initial production release
- Complete CI/CD pipeline
- Monitoring and observability setup
- Automated deployment scripts