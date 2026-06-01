# DevOps Runbook - Incident Response, Monitoring, and Scaling

## Table of Contents

1. [Introduction](#introduction)
2. [System Architecture](#system-architecture)
3. [Monitoring Stack](#monitoring-stack)
4. [Alerting Rules](#alerting-rules)
5. [Incident Response](#incident-response)
6. [Common Incidents](#common-incidents)
7. [Scaling Procedures](#scaling-procedures)
8. [Backup and Recovery](#backup-and-recovery)
9. [Maintenance Procedures](#maintenance-procedures)
10. [Runbook Automation](#runbook-automation)

## Introduction

This runbook provides comprehensive procedures for operating, monitoring, and troubleshooting the MyApp production environment. It is designed for on-call engineers and DevOps personnel.

### Purpose

- Standardize incident response procedures
- Reduce Mean Time to Resolution (MTTR)
- Document known issues and their solutions
- Provide guidelines for scaling and capacity planning

### Scope

This runbook covers the following services:
- Node.js Application (Port 3000, internal)
- PostgreSQL Database (Port 5432, internal)
- Redis Cache (Port 6379, internal)
- Nginx Reverse Proxy (Port 80, external)
- Prometheus Monitoring (Port 9090)
- Grafana Dashboards (Port 3001)

## System Architecture

### Network Topology

```
Internet
    │
    ▼
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Firewall  │────▶│   Nginx     │────▶│   Node.js   │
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

### Data Flow

1. Client sends HTTP request to `https://yourdomain.com`
2. Nginx terminates SSL and forwards to Node.js app
3. Node.js processes request, queries PostgreSQL/Redis
4. Response flows back through Nginx to client

## Monitoring Stack

### Prometheus Configuration

Prometheus is configured to scrape metrics from all services every 15 seconds.

**Key Metrics:**

| Metric Name | Description | Type |
|-------------|-------------|------|
| `http_requests_total` | Total HTTP requests | Counter |
| `http_request_duration_seconds` | Request latency | Histogram |
| `database_connections_active` | Active DB connections | Gauge |
| `redis_cache_hits_total` | Cache hits | Counter |
| `redis_cache_misses_total` | Cache misses | Counter |
| `node_memory_usage_bytes` | Container memory usage | Gauge |
| `node_cpu_usage_seconds` | Container CPU usage | Counter |

### Grafana Dashboards

**Dashboard 1: Application Overview**
- Request rate (RPS)
- Error rate (5xx responses)
- P50/P95/P99 latency
- Active users

**Dashboard 2: Database Performance**
- Connection pool utilization
- Query execution time
- Slow queries (>100ms)
- Disk I/O

**Dashboard 3: Infrastructure**
- CPU/Memory usage per container
- Network I/O
- Disk space
- Container restarts

## Alerting Rules

### Critical Alerts (PagerDuty)

| Alert Name | Condition | Severity | Response Time |
|------------|-----------|----------|---------------|
| Service Down | Health check fails for 1 minute | Critical | 5 minutes |
| High Error Rate | 5xx > 5% for 5 minutes | Critical | 10 minutes |
| Database Connection Pool Exhausted | Connections > 90% for 2 minutes | Critical | 5 minutes |
| Disk Space Critical | Disk usage > 95% | Critical | 15 minutes |
| Memory Leak Detected | Memory usage increasing > 10%/hour | Critical | 10 minutes |

### Warning Alerts (Email/Slack)

| Alert Name | Condition | Severity | Response Time |
|------------|-----------|----------|---------------|
| High Latency | P99 latency > 2s for 5 minutes | Warning | 30 minutes |
| Cache Hit Rate Low | Hit rate < 80% for 10 minutes | Warning | 1 hour |
| Slow Queries | Queries > 500ms for 5 minutes | Warning | 1 hour |
| CPU Usage High | CPU > 80% for 10 minutes | Warning | 30 minutes |

## Incident Response

### Incident Severity Levels

**SEV1**: Complete service outage or data loss
**SEV2**: Major feature degradation affecting many users
**SEV3**: Minor feature degradation or cosmetic issues
**SEV4**: Non-critical issues, bugs

### Incident Response Flow

1. **Detection** (Alert triggers or user reports)
2. **Triage** (Assess severity and impact)
3. **Containment** (Mitigate immediate damage)
4. **Resolution** (Apply fix)
5. **Post-Mortem** (Root cause analysis)

### Communication Protocol

1. **Initial Notification**: Alert on-call engineer via PagerDuty
2. **Status Update**: Every 30 minutes during SEV1/SEV2
3. **Resolution**: Notify stakeholders via Slack #incidents channel
4. **Post-Mortem**: Schedule within 48 hours of resolution

## Common Incidents

### Incident 1: Application Unresponsive

**Symptoms:**
- Health check fails
- Users receive 502/503 errors
- Alert: "Service Down"

**Immediate Actions:**
1. SSH into the server
2. Check container status:
   ```bash
   docker-compose ps
   ```
3. View application logs:
   ```bash
   docker-compose logs --tail=100 app
   ```
4. Check resource usage:
   ```bash
   docker stats
   ```

**Root Cause Analysis:**
- Check for memory leaks in recent code changes
- Verify database connectivity
- Check for deadlocks or long-running queries

**Resolution:**
1. Restart the application container:
   ```bash
   docker-compose restart app
   ```
2. If issue persists, rollback to previous version:
   ```bash
   ./deploy.sh --rollback
   ```
3. Scale up resources if memory/CPU is exhausted

### Incident 2: Database Connection Pool Exhaustion

**Symptoms:**
- Error logs show "Too many connections"
- Application becomes slow or unresponsive
- Alert: "Database Connection Pool Exhausted"

**Immediate Actions:**
1. Check current connections:
   ```sql
   SELECT count(*) FROM pg_stat_activity;
   ```
2. Identify idle connections:
   ```sql
   SELECT pid, state, query FROM pg_stat_activity WHERE state = 'idle';
   ```
3. Kill idle connections:
   ```sql
   SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = 'idle';
   ```

**Root Cause Analysis:**
- Check for connection leaks in application code
- Verify connection pool settings in application config
- Look for slow queries holding connections

**Resolution:**
1. Increase max_connections in PostgreSQL config
2. Fix connection leak in application code
3. Implement connection pooling middleware

### Incident 3: High Memory Usage

**Symptoms:**
- Container memory usage > 90%
- OOM kills occurring
- Application crashes

**Immediate Actions:**
1. Check memory usage:
   ```bash
   docker stats --no-stream
   ```
2. Identify top memory consumers:
   ```bash
   docker-compose top app
   ```
3. Check for memory leaks in logs:
   ```bash
   docker-compose logs app | grep -i "memory|heap"
   ```

**Root Cause Analysis:**
- Review recent code changes for memory leaks
- Check for unbounded caches
- Verify garbage collection behavior

**Resolution:**
1. Increase container memory limit in docker-compose.yml
2. Restart the container to clear memory
3. Fix memory leak in application code
4. Implement memory monitoring and alerting

## Scaling Procedures

### Horizontal Scaling (Adding More Instances)

1. **Update docker-compose.yml**:
   ```yaml
   app:
     deploy:
       replicas: 3
   ```

2. **Update Nginx configuration** to load balance:
   ```nginx
   upstream app_servers {
       server app:3000;
       server app:3000;
       server app:3000;
   }
   ```

3. **Restart the stack**:
   ```bash
   docker-compose up -d --scale app=3
   ```

### Vertical Scaling (Increasing Resources)

1. **Update docker-compose.yml**:
   ```yaml
   app:
     deploy:
       resources:
         limits:
           cpus: '2'
           memory: 4G
   ```

2. **Apply changes**:
   ```bash
   docker-compose up -d
   ```

### Database Scaling

1. **Read Replicas**: Add read-only replicas for read-heavy workloads
2. **Connection Pooling**: Use PgBouncer for connection management
3. **Sharding**: Partition data across multiple database instances

## Backup and Recovery

### Automated Backups

**Database Backup (Daily)**:
```bash
0 2 * * * docker-compose exec -T db pg_dump -U myapp_user myapp_database > /backups/db_$(date +\%Y\%m\%d).sql
```

**Configuration Backup (Weekly)**:
```bash
0 3 * * 0 tar -czf /backups/config_$(date +\%Y\%m\%d).tar.gz /opt/myapp/.env /opt/myapp/docker-compose.yml
```

### Recovery Procedures

1. **Restore Database**:
   ```bash
   cat /backups/db_20240101.sql | docker-compose exec -T db psql -U myapp_user myapp_database
   ```

2. **Restore Configuration**:
   ```bash
   tar -xzf /backups/config_20240101.tar.gz -C /opt/myapp/
   ```

## Maintenance Procedures

### Regular Maintenance Tasks

**Daily:**
- Check logs for errors
- Monitor disk usage
- Verify backups completed

**Weekly:**
- Review performance metrics
- Update dependencies
- Rotate logs

**Monthly:**
- Security patching
- Performance tuning
- Capacity planning

### Maintenance Windows

- Scheduled: Every Sunday 2:00 AM - 4:00 AM UTC
- Emergency: As needed with 15-minute notice

## Runbook Automation

### Automated Responses

1. **Auto-restart**: If health check fails 3 times, auto-restart container
2. **Auto-scale**: If CPU > 80% for 10 minutes, add instance
3. **Auto-cleanup**: Remove old images and volumes weekly

### Playbook Scripts

Scripts are located in `/opt/myapp/scripts/`:

- `health_check.sh`: Verify all services are healthy
- `auto_scale.sh`: Scale services based on metrics
- `cleanup.sh`: Remove unused Docker resources
- `backup.sh`: Execute full system backup

### Monitoring Aliases

Add to `/etc/profile`:
```bash
alias dlogs='docker-compose logs --tail=50 -f'
alias dstat='docker stats --no-stream'
alias dhealth='curl -s http://localhost:80/health | jq .'
```

---

**Document Version**: 1.0
**Last Updated**: 2024-01-01
**Owner**: DevOps Team
**Review Cycle**: Quarterly