# DevOps Runbook - Incident Response, Monitoring, and Scaling

## Table of Contents
1. [Incident Response](#incident-response)
2. [Monitoring](#monitoring)
3. [Scaling Procedures](#scaling-procedures)
4. [Backup and Recovery](#backup-and-recovery)
5. [Performance Tuning](#performance-tuning)
6. [Security Incidents](#security-incidents)
7. [Maintenance Procedures](#maintenance-procedures)

---

## 1. Incident Response

### 1.1 Incident Severity Levels

| Level | Definition | Response Time | Escalation |
|-------|------------|---------------|------------|
| **P0** | Complete system outage | 5 minutes | CTO, VP Engineering |
| **P1** | Major feature degradation | 15 minutes | Engineering Manager |
| **P2** | Partial degradation | 1 hour | Team Lead |
| **P3** | Minor issue | 24 hours | On-call engineer |

### 1.2 Incident Response Workflow

#### Step 1: Detection
- **Automated**: Prometheus alerts, health check failures, log anomalies
- **Manual**: User reports, monitoring dashboards, routine checks

#### Step 2: Triage
```bash
# 1. Check current status
docker-compose ps
docker-compose logs --tail=100 app

# 2. Check resource usage
docker stats --no-stream

# 3. Check health endpoints
curl -f http://localhost/health
curl -f http://localhost/metrics

# 4. Check database connectivity
docker-compose exec db pg_isready -U $DB_USER
```

#### Step 3: Diagnosis

**Application Issues:**
```bash
# Check application logs for errors
docker-compose logs --tail=500 app | grep -i error

# Check for memory leaks
docker stats app --no-stream

# Check for slow queries
docker-compose logs app | grep "slow query"
```

**Database Issues:**
```sql
-- Check active connections
SELECT count(*) FROM pg_stat_activity;

-- Check long-running queries
SELECT pid, now() - pg_stat_activity.query_start AS duration, query
FROM pg_stat_activity
WHERE state != 'idle'
ORDER BY duration DESC;

-- Check table bloat
SELECT schemaname, tablename, n_dead_tup, n_live_tup
FROM pg_stat_user_tables
WHERE n_dead_tup > 1000;
```

**Cache Issues:**
```bash
# Check Redis memory usage
docker-compose exec redis redis-cli INFO memory

# Check cache hit ratio
docker-compose exec redis redis-cli INFO stats | grep hits

# Check connected clients
docker-compose exec redis redis-cli CLIENT LIST
```

#### Step 4: Mitigation

**Immediate Actions:**
```bash
# Restart a service
docker-compose restart app

# Scale up resources
docker-compose up -d --scale app=3

# Rollback to previous version
./deploy.sh production rollback

# Clear cache
docker-compose exec redis redis-cli FLUSHALL
```

**Long-term Fixes:**
- Code deployment with fix
- Configuration changes
- Infrastructure scaling
- Database optimization

#### Step 5: Resolution

```bash
# Verify fix
curl -f http://localhost/health
docker-compose ps

# Update incident status
# Notify stakeholders
# Create post-mortem
```

### 1.3 Common Incident Playbooks

#### Playbook: Application Unresponsive

**Symptoms:**
- Health check fails
- 502/503 errors from proxy
- High latency on all endpoints

**Diagnosis:**
```bash
# 1. Check if process is running
docker-compose top app

# 2. Check resource limits
docker inspect app | jq '.[0].HostConfig.Memory'

# 3. Check for OOM kills
dmesg | grep -i "killed process"

# 4. Check application logs
docker-compose logs --tail=200 app
```

**Resolution:**
```bash
# 1. Restart with increased resources
docker-compose up -d --scale app=2

# 2. If OOM, increase memory limit
# Edit docker-compose.yml and increase memory

# 3. If stuck, force restart
docker-compose kill app
docker-compose up -d app
```

#### Playbook: Database Connection Spike

**Symptoms:**
- "Too many connections" errors
- Slow query responses
- High CPU on database

**Diagnosis:**
```sql
-- Check connection count
SELECT count(*) FROM pg_stat_activity;

-- Check for idle connections
SELECT count(*) FROM pg_stat_activity WHERE state = 'idle';

-- Check for waiting connections
SELECT count(*) FROM pg_stat_activity WHERE wait_event IS NOT NULL;
```

**Resolution:**
```bash
# 1. Kill idle connections
docker-compose exec db psql -U $DB_USER -c "
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE state = 'idle' AND age(now(), query_start) > interval '1 hour';
"

# 2. Increase max connections
docker-compose exec db psql -U $DB_USER -c "ALTER SYSTEM SET max_connections = 300;"

# 3. Add connection pooling (PgBouncer)
# Deploy PgBouncer container
```

#### Playbook: Memory Leak

**Symptoms:**
- Gradual increase in memory usage
- Frequent GC pauses
- Eventual OOM kills

**Diagnosis:**
```bash
# Monitor memory over time
while true; do
    docker stats app --no-stream --format "{{.MemUsage}}" >> mem_usage.log
    sleep 60
done

# Check heap dumps
docker exec app node --heapsnapshot-signal SIGUSR2
```

**Resolution:**
```bash
# 1. Restart to clear memory
docker-compose restart app

# 2. Deploy fix with proper memory management
# 3. Add memory monitoring alert
```

---

## 2. Monitoring

### 2.1 Key Metrics

#### Application Metrics
```
http_requests_total{status="200",method="GET",path="/api/v1/users"}
http_request_duration_seconds{quantile="0.95"}
http_requests_in_flight
application_uptime_seconds
```

#### Database Metrics
```
pg_stat_database_tup_fetched
pg_stat_database_tup_inserted
pg_stat_database_conflicts
pg_stat_bgwriter_buffers_alloc
```

#### Cache Metrics
```
redis_connected_clients
redis_used_memory
redis_keyspace_hits
redis_keyspace_misses
```

#### System Metrics
```
node_memory_MemAvailable_bytes
node_cpu_seconds_total
node_filesystem_avail_bytes
node_network_receive_bytes_total
```

### 2.2 Alerting Rules

```yaml
# Prometheus alerting rules
groups:
  - name: application
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High HTTP error rate ({{ $value }}%)"

      - alert: HighLatency
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 2
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High latency detected ({{ $value }}s)"

      - alert: LowCacheHitRate
        expr: rate(cache_hits_total[5m]) / (rate(cache_hits_total[5m]) + rate(cache_misses_total[5m])) < 0.8
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Cache hit rate below 80%"
```

### 2.3 Dashboard Configuration

**Grafana Dashboard Panels:**
1. Request Rate (RPM) - Time series
2. Error Rate (%) - Time series
3. P95 Latency - Time series
4. Active Connections - Gauge
5. Memory Usage - Time series
6. CPU Usage - Time series
7. Disk I/O - Time series
8. Network Traffic - Time series

---

## 3. Scaling Procedures

### 3.1 Horizontal Scaling

**Application:**
```bash
# Scale up
docker-compose up -d --scale app=5

# Scale down
docker-compose up -d --scale app=2

# With load balancer update
# Update nginx upstream configuration
```

**Database:**
```bash
# Add read replica
docker-compose up -d db-replica

# Configure replication
docker-compose exec db psql -c "SELECT * FROM pg_create_physical_replication_slot('replica_1');"
```

### 3.2 Vertical Scaling

**Docker Resource Limits:**
```yaml
# Increase resources in docker-compose.yml
services:
  app:
    deploy:
      resources:
        limits:
          cpus: '2.0'
          memory: 1G
```

**Database Tuning:**
```sql
-- Increase shared buffers
ALTER SYSTEM SET shared_buffers = '512MB';

-- Increase work memory
ALTER SYSTEM SET work_mem = '64MB';

-- Increase maintenance work memory
ALTER SYSTEM SET maintenance_work_mem = '256MB';
```

### 3.3 Auto-scaling Configuration

```yaml
# Docker Swarm auto-scaling
version: '3.8'
services:
  app:
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '0.5'
          memory: 256M
      update_config:
        parallelism: 1
        delay: 10s
      rollback_config:
        parallelism: 1
        delay: 10s
      restart_policy:
        condition: on-failure
```

---

## 4. Backup and Recovery

### 4.1 Database Backup

**Automated Backup Script:**
```bash
#!/bin/bash
# backup.sh - Automated database backup

BACKUP_DIR="/backups/postgres"
RETENTION_DAYS=30
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Create backup
docker-compose exec -T db pg_dump -U $DB_USER $DB_NAME | gzip > "$BACKUP_DIR/db_$TIMESTAMP.sql.gz"

# Verify backup
gunzip -t "$BACKUP_DIR/db_$TIMESTAMP.sql.gz"

# Remove old backups
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +$RETENTION_DAYS -delete
```

**Cron Schedule:**
```bash
# Every 6 hours
0 */6 * * * /usr/local/bin/backup.sh

# Daily full backup
0 2 * * * /usr/local/bin/backup.sh full
```

### 4.2 Recovery Procedure

**Full Recovery:**
```bash
# 1. Stop application
docker-compose stop app

# 2. Restore database
gunzip -c /backups/postgres/db_20240101_120000.sql.gz | docker-compose exec -T db psql -U $DB_USER $DB_NAME

# 3. Verify data
docker-compose exec db psql -U $DB_USER -c "SELECT count(*) FROM users;"

# 4. Start application
docker-compose start app
```

**Point-in-Time Recovery:**
```bash
# 1. Set recovery target time
docker-compose exec db psql -c "SELECT pg_create_restore_point('recovery_point');"

# 2. Restore to specific time
docker-compose exec db bash -c "pg_ctl -D /var/lib/postgresql/data -l /tmp/logfile stop"
docker-compose exec db bash -c "pg_ctl -D /var/lib/postgresql/data -l /tmp/logfile start -o '-P -r recovery.conf'"
```

---

## 5. Performance Tuning

### 5.1 Application Tuning

**Node.js Optimization:**
```javascript
// Cluster mode for multi-core
import cluster from 'cluster';
import numCPUs from 'os'.cpus().length;

if (cluster.isMaster) {
    for (let i = 0; i < numCPUs; i++) {
        cluster.fork();
    }
} else {
    // Worker code
}
```

**Connection Pooling:**
```javascript
const { Pool } = require('pg');
const pool = new Pool({
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});
```

### 5.2 Database Tuning

**PostgreSQL Configuration:**
```ini
# postgresql.conf
max_connections = 200
shared_buffers = 256MB
effective_cache_size = 768MB
maintenance_work_mem = 64MB
checkpoint_completion_target = 0.7
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1
effective_io_concurrency = 200
work_mem = 6553kB
min_wal_size = 1GB
max_wal_size = 4GB
max_worker_processes = 8
max_parallel_workers_per_gather = 4
max_parallel_workers = 8
```

### 5.3 Cache Tuning

**Redis Configuration:**
```ini
# redis.conf
maxmemory 256mb
maxmemory-policy allkeys-lru
save 900 1
save 300 10
save 60 10000
appendonly yes
appendfsync everysec
```

---

## 6. Security Incidents

### 6.1 Breach Response

**Immediate Actions:**
```bash
# 1. Isolate affected systems
docker-compose stop app
docker-compose stop proxy

# 2. Rotate credentials
# Update .env file with new secrets
# Restart services

# 3. Collect forensic data
docker-compose logs --tail=10000 app > forensic_logs.txt
docker inspect app > forensic_container.txt
```

### 6.2 Vulnerability Response

**Critical Vulnerability:**
```bash
# 1. Identify affected component
docker scout quickview $IMAGE_NAME

# 2. Apply patch
docker-compose pull app
docker-compose up -d app

# 3. Verify fix
docker scout quickview $IMAGE_NAME
```

---

## 7. Maintenance Procedures

### 7.1 Routine Maintenance

**Daily Tasks:**
- [ ] Check monitoring dashboards
- [ ] Review error logs
- [ ] Verify backup completion
- [ ] Check disk usage

**Weekly Tasks:**
- [ ] Update dependencies
- [ ] Review performance metrics
- [ ] Check SSL certificate expiry
- [ ] Audit user access

**Monthly Tasks:**
- [ ] Rotate secrets
- [ ] Full security scan
- [ ] Database vacuum and analyze
- [ ] Review and update runbook

### 7.2 Maintenance Windows

**Scheduled Maintenance:**
```bash
# 1. Announce maintenance
# 2. Enable maintenance mode
docker-compose exec app node maintenance.js enable

# 3. Perform maintenance
# 4. Verify system
# 5. Disable maintenance mode
docker-compose exec app node maintenance.js disable
```

### 7.3 Update Procedures

**Docker Update:**
```bash
# 1. Pull new images
docker-compose pull

# 2. Recreate containers
docker-compose up -d

# 3. Verify
docker-compose ps
```

**Database Migration:**
```bash
# 1. Backup database
docker-compose exec db pg_dump -U $DB_USER $DB_NAME > pre_migration_backup.sql

# 2. Run migration
docker-compose run --rm app npm run migrate

# 3. Verify
docker-compose run --rm app npm run migrate:status
```

---

## Appendix

### A. Useful Commands

```bash
# Check container health
docker inspect --format='{{json .State.Health}}' app

# Stream logs in real-time
docker-compose logs -f app

# Execute command in container
docker-compose exec app node -e "console.log(process.env)"

# Check network connectivity
docker-compose exec app ping db

# Monitor resource usage
docker stats $(docker-compose ps -q)
```

### B. Emergency Contacts

| Role | Name | Phone | Email |
|------|------|-------|-------|
| On-call Engineer | John Doe | +1-555-0100 | john@example.com |
| Engineering Manager | Jane Smith | +1-555-0101 | jane@example.com |
| CTO | Bob Johnson | +1-555-0102 | bob@example.com |

### C. Escalation Matrix

```
Level 1: On-call Engineer (15 min response)
Level 2: Team Lead (30 min response)
Level 3: Engineering Manager (1 hour response)
Level 4: VP Engineering (2 hour response)
Level 5: CTO (4 hour response)
```

### D. Post-Mortem Template

```markdown
# Incident Post-Mortem

## Summary
- Date: 
- Duration: 
- Severity: 
- Impact: 

## Timeline
- Detection: 
- Response: 
- Mitigation: 
- Resolution: 

## Root Cause Analysis
- Direct cause: 
- Contributing factors: 

## Action Items
- [ ] Fix 1
- [ ] Fix 2
- [ ] Monitoring improvement
- [ ] Documentation update

## Lessons Learned
- What went well:
- What went wrong:
- What to improve:
```

---

*Last Updated: 2024-01-01*
*Maintained by: DevOps Team*
*Review Cycle: Monthly*