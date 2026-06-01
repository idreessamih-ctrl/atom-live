#!/bin/bash
# =============================================================================
# Deployment Script for Production Environment
# =============================================================================
# This script handles the complete deployment process including:
# - Pre-deployment checks
# - Database migrations
# - Zero-downtime deployment
# - Health checks
# - Rollback capabilities
# =============================================================================

set -euo pipefail  # Exit on error, undefined variables, and pipe failures

# =============================================================================
# Configuration
# =============================================================================

# Application name
APP_NAME="app-server"

# Deployment directory
DEPLOY_DIR="/opt/${APP_NAME}"

# Backup directory
BACKUP_DIR="/backups/${APP_NAME}"

# Log file
LOG_FILE="/var/log/${APP_NAME}/deploy.log"

# Docker Compose file
COMPOSE_FILE="${DEPLOY_DIR}/docker-compose.yml"

# Environment file
ENV_FILE="${DEPLOY_DIR}/.env"

# Current timestamp
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# =============================================================================
# Color codes for output
# =============================================================================
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# =============================================================================
# Logging functions
# =============================================================================

log_info() {
    echo -e "${BLUE}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
    echo "$(date '+%Y-%m-%d %H:%M:%S') [INFO] - $1" >> "${LOG_FILE}"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
    echo "$(date '+%Y-%m-%d %H:%M:%S') [SUCCESS] - $1" >> "${LOG_FILE}"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
    echo "$(date '+%Y-%m-%d %H:%M:%S') [WARNING] - $1" >> "${LOG_FILE}"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
    echo "$(date '+%Y-%m-%d %H:%M:%S') [ERROR] - $1" >> "${LOG_FILE}"
}

# =============================================================================
# Error handling
# =============================================================================

cleanup() {
    local exit_code=$?
    if [ $exit_code -ne 0 ]; then
        log_error "Deployment failed with exit code: ${exit_code}"
        log_info "Initiating rollback procedure..."
        rollback
    fi
    exit $exit_code
}

trap cleanup EXIT

# =============================================================================
# Pre-deployment checks
# =============================================================================

pre_deployment_checks() {
    log_info "Starting pre-deployment checks..."
    
    # Check if running as root
    if [ "$EUID" -ne 0 ]; then 
        log_error "Please run as root"
        exit 1
    fi
    
    # Check if deployment directory exists
    if [ ! -d "${DEPLOY_DIR}" ]; then
        log_error "Deployment directory ${DEPLOY_DIR} does not exist"
        exit 1
    fi
    
    # Check if Docker is installed
    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed"
        exit 1
    fi
    
    # Check if Docker Compose is installed
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose is not installed"
        exit 1
    fi
    
    # Check if Docker daemon is running
    if ! docker info &> /dev/null; then
        log_error "Docker daemon is not running"
        exit 1
    fi
    
    # Check disk space (minimum 10GB free)
    local available_space=$(df / | tail -1 | awk '{print $4}')
    if [ "${available_space}" -lt 10485760 ]; then
        log_error "Insufficient disk space. Minimum 10GB required."
        exit 1
    fi
    
    # Check memory (minimum 4GB free)
    local available_memory=$(free -m | awk '/^Mem:/{print $7}')
    if [ "${available_memory}" -lt 4096 ]; then
        log_warning "Low memory available: ${available_memory}MB"
    fi
    
    # Check if environment file exists
    if [ ! -f "${ENV_FILE}" ]; then
        log_error "Environment file ${ENV_FILE} does not exist"
        exit 1
    fi
    
    log_success "Pre-deployment checks passed"
}

# =============================================================================
# Database backup
# =============================================================================

backup_database() {
    log_info "Creating database backup..."
    
    # Create backup directory if it doesn't exist
    mkdir -p "${BACKUP_DIR}"
    
    # Get database credentials from environment file
    local db_user=$(grep DB_USER "${ENV_FILE}" | cut -d '=' -f2)
    local db_password=$(grep DB_PASSWORD "${ENV_FILE}" | cut -d '=' -f2)
    local db_name=$(grep DB_NAME "${ENV_FILE}" | cut -d '=' -f2)
    
    # Create backup filename
    local backup_file="${BACKUP_DIR}/pre_deploy_${TIMESTAMP}.sql.gz"
    
    # Run pg_dump inside the PostgreSQL container
    docker exec app-postgres pg_dump -U "${db_user}" "${db_name}" | gzip > "${backup_file}"
    
    # Verify backup was created
    if [ -f "${backup_file}" ]; then
        local backup_size=$(du -h "${backup_file}" | cut -f1)
        log_success "Database backup created: ${backup_file} (${backup_size})"
    else
        log_error "Database backup failed"
        exit 1
    fi
}

# =============================================================================
# Pull latest Docker images
# =============================================================================

pull_latest_images() {
    log_info "Pulling latest Docker images..."
    
    cd "${DEPLOY_DIR}"
    
    # Pull the latest application image
    docker-compose -f "${COMPOSE_FILE}" pull app
    
    # Pull other service images
    docker-compose -f "${COMPOSE_FILE}" pull postgres redis nginx
    
    log_success "Docker images pulled successfully"
}

# =============================================================================
# Run database migrations
# =============================================================================

run_migrations() {
    log_info "Running database migrations..."
    
    cd "${DEPLOY_DIR}"
    
    # Run migrations container
    docker-compose -f "${COMPOSE_FILE}" run --rm migrations
    
    # Check migration exit code
    if [ $? -eq 0 ]; then
        log_success "Database migrations completed successfully"
    else
        log_error "Database migrations failed"
        exit 1
    fi
}

# =============================================================================
# Deploy application with zero-downtime
# =============================================================================

deploy_application() {
    log_info "Starting zero-downtime deployment..."
    
    cd "${DEPLOY_DIR}"
    
    # Step 1: Scale up new instances
    log_info "Scaling up new application instances..."
    docker-compose -f "${COMPOSE_FILE}" up -d --no-deps --scale app=2 --no-recreate app
    
    # Step 2: Wait for new instances to be healthy
    log_info "Waiting for new instances to become healthy..."
    sleep 30
    
    # Step 3: Check health of new instances
    local health_check=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/health)
    if [ "${health_check}" != "200" ]; then
        log_error "Health check failed for new instances"
        rollback
        exit 1
    fi
    
    # Step 4: Scale down old instances
    log_info "Scaling down old application instances..."
    docker-compose -f "${COMPOSE_FILE}" up -d --no-deps --scale app=1 app
    
    # Step 5: Remove unused containers and images
    log_info "Cleaning up unused resources..."
    docker system prune -f --volumes
    
    log_success "Application deployed successfully"
}

# =============================================================================
# Verify deployment
# =============================================================================

verify_deployment() {
    log_info "Verifying deployment..."
    
    # Check application health
    local health_check=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/health)
    if [ "${health_check}" != "200" ]; then
        log_error "Application health check failed"
        rollback
        exit 1
    fi
    
    # Check database connection
    local db_check=$(curl -s http://localhost:3000/health/database)
    if [ "${db_check}" != "ok" ]; then
        log_error "Database connection check failed"
        rollback
        exit 1
    fi
    
    # Check Redis connection
    local redis_check=$(curl -s http://localhost:3000/health/redis)
    if [ "${redis_check}" != "ok" ]; then
        log_warning "Redis connection check failed"
    fi
    
    log_success "Deployment verified successfully"
}

# =============================================================================
# Rollback procedure
# =============================================================================

rollback() {
    log_warning "Initiating rollback procedure..."
    
    cd "${DEPLOY_DIR}"
    
    # Restore previous Docker Compose configuration
    if [ -f "${COMPOSE_FILE}.bak" ]; then
        cp "${COMPOSE_FILE}.bak" "${COMPOSE_FILE}"
        log_info "Restored previous Docker Compose configuration"
    fi
    
    # Restore previous environment file
    if [ -f "${ENV_FILE}.bak" ]; then
        cp "${ENV_FILE}.bak" "${ENV_FILE}"
        log_info "Restored previous environment configuration"
    fi
    
    # Restart with previous configuration
    docker-compose -f "${COMPOSE_FILE}" up -d --force-recreate
    
    # Restore database from backup
    local latest_backup=$(ls -t "${BACKUP_DIR}"/*.sql.gz 2>/dev/null | head -1)
    if [ -n "${latest_backup}" ]; then
        log_info "Restoring database from backup: ${latest_backup}"
        gunzip -c "${latest_backup}" | docker exec -i app-postgres psql -U "${db_user}" "${db_name}"
        log_success "Database restored from backup"
    fi
    
    log_success "Rollback completed"
}

# =============================================================================
# Post-deployment tasks
# =============================================================================

post_deployment() {
    log_info "Running post-deployment tasks..."
    
    # Clear application cache
    log_info "Clearing application cache..."
    curl -X POST http://localhost:3000/api/cache/clear
    
    # Warm up cache
    log_info "Warming up cache..."
    curl -X POST http://localhost:3000/api/cache/warm
    
    # Send deployment notification
    log_info "Sending deployment notification..."
    local slack_webhook=$(grep SLACK_WEBHOOK_URL "${ENV_FILE}" | cut -d '=' -f2)
    if [ -n "${slack_webhook}" ]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"✅ Deployment successful!\\nTimestamp: ${TIMESTAMP}\\nVersion: $(git rev-parse --short HEAD)\"}" \
            "${slack_webhook}"
    fi
    
    log_success "Post-deployment tasks completed"
}

# =============================================================================
# Main deployment flow
# =============================================================================

main() {
    log_info "=========================================="
    log_info "Starting deployment process"
    log_info "Timestamp: ${TIMESTAMP}"
    log_info "Application: ${APP_NAME}"
    log_info "=========================================="
    
    # Run pre-deployment checks
    pre_deployment_checks
    
    # Create database backup
    backup_database
    
    # Backup current configuration
    cp "${COMPOSE_FILE}" "${COMPOSE_FILE}.bak"
    cp "${ENV_FILE}" "${ENV_FILE}.bak"
    
    # Pull latest images
    pull_latest_images
    
    # Run database migrations
    run_migrations
    
    # Deploy application
    deploy_application
    
    # Verify deployment
    verify_deployment
    
    # Run post-deployment tasks
    post_deployment
    
    log_info "=========================================="
    log_success "Deployment completed successfully"
    log_info "Timestamp: ${TIMESTAMP}"
    log_info "=========================================="
}

# =============================================================================
# Execute main function
# =============================================================================

main "$@"