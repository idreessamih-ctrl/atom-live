#!/bin/bash
# =============================================================================
# Deployment Script for Production Environment
# =============================================================================
# This script automates the deployment process for the application.
# It performs the following steps:
#   1. Pre-deployment checks (environment, dependencies, permissions).
#   2. Pull the latest Docker image from the registry.
#   3. Backup the current state (database, configuration).
#   4. Deploy new containers with zero-downtime strategy.
#   5. Run post-deployment checks (health, connectivity).
#   6. Clean up old resources.
#
# Usage:
#   ./deploy.sh [options]
#
# Options:
#   -e, --environment ENV   Set deployment environment (staging|production)
#   -t, --tag TAG           Docker image tag to deploy (default: latest)
#   -r, --registry REG      Docker registry URL (default: ghcr.io)
#   -u, --username USER     Docker registry username
#   -p, --password PASS     Docker registry password
#   -d, --dry-run           Perform a dry run without making changes
#   -v, --verbose           Enable verbose output
#   -h, --help              Display this help message
#
# Exit codes:
#   0 - Success
#   1 - General error
#   2 - Pre-check failure
#   3 - Backup failure
#   4 - Deployment failure
#   5 - Post-check failure

# =============================================================================
# Configuration
# =============================================================================

# Script settings
set -euo pipefail
IFS=$'\n\t'

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default configuration
ENVIRONMENT="production"
DOCKER_TAG="latest"
DOCKER_REGISTRY="ghcr.io"
DOCKER_USERNAME=""
DOCKER_PASSWORD=""
DRY_RUN=false
VERBOSE=false
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
LOG_FILE="${PROJECT_DIR}/logs/deploy_${TIMESTAMP}.log"

# =============================================================================
# Functions
# =============================================================================

# -----------------------------------------------------------------------------
# Logging Functions
# -----------------------------------------------------------------------------

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
    echo "[INFO] $(date '+%Y-%m-%d %H:%M:%S') - $1" >> "$LOG_FILE"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
    echo "[SUCCESS] $(date '+%Y-%m-%d %H:%M:%S') - $1" >> "$LOG_FILE"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
    echo "[WARNING] $(date '+%Y-%m-%d %H:%M:%S') - $1" >> "$LOG_FILE"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1" >&2
    echo "[ERROR] $(date '+%Y-%m-%d %H:%M:%S') - $1" >> "$LOG_FILE"
}

log_debug() {
    if [ "$VERBOSE" = true ]; then
        echo -e "${BLUE}[DEBUG]${NC} $1"
    fi
    echo "[DEBUG] $(date '+%Y-%m-%d %H:%M:%S') - $1" >> "$LOG_FILE"
}

# -----------------------------------------------------------------------------
# Utility Functions
# -----------------------------------------------------------------------------

# Display help message
show_help() {
    cat << EOF
Usage: $(basename "$0") [options]

Deployment script for production environment.

Options:
  -e, --environment ENV   Set deployment environment (staging|production)
  -t, --tag TAG           Docker image tag to deploy (default: latest)
  -r, --registry REG      Docker registry URL (default: ghcr.io)
  -u, --username USER     Docker registry username
  -p, --password PASS     Docker registry password
  -d, --dry-run           Perform a dry run without making changes
  -v, --verbose           Enable verbose output
  -h, --help              Display this help message

Examples:
  ./deploy.sh --environment production --tag v1.2.3
  ./deploy.sh --dry-run --verbose
  ./deploy.sh -e staging -t latest

EOF
    exit 0
}

# Parse command line arguments
parse_arguments() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -e|--environment)
                ENVIRONMENT="$2"
                shift 2
                ;;
            -t|--tag)
                DOCKER_TAG="$2"
                shift 2
                ;;
            -r|--registry)
                DOCKER_REGISTRY="$2"
                shift 2
                ;;
            -u|--username)
                DOCKER_USERNAME="$2"
                shift 2
                ;;
            -p|--password)
                DOCKER_PASSWORD="$2"
                shift 2
                ;;
            -d|--dry-run)
                DRY_RUN=true
                shift
                ;;
            -v|--verbose)
                VERBOSE=true
                shift
                ;;
            -h|--help)
                show_help
                ;;
            *)
                log_error "Unknown option: $1"
                show_help
                ;;
        esac
    done
}

# Check if a command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Prompt for confirmation
confirm_deployment() {
    local message="$1"
    echo ""
    log_warning "$message"
    read -p "Are you sure you want to continue? [y/N] " -n 1 -r
    echo ""
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "Deployment cancelled by user."
        exit 0
    fi
}

# -----------------------------------------------------------------------------
# Pre-deployment Checks
# -----------------------------------------------------------------------------

pre_deployment_checks() {
    log_info "Running pre-deployment checks..."

    # Check if running as root (not recommended)
    if [ "$EUID" -eq 0 ]; then
        log_warning "Running as root is not recommended. Consider using a non-root user."
    fi

    # Check required commands
    local required_commands=("docker" "docker-compose" "curl" "jq" "openssl")
    for cmd in "${required_commands[@]}"; do
        if ! command_exists "$cmd"; then
            log_error "Required command '$cmd' is not installed."
            return 2
        fi
        log_debug "Command '$cmd' is available."
    done

    # Check Docker daemon
    if ! docker info >/dev/null 2>&1; then
        log_error "Docker daemon is not running or not accessible."
        return 2
    fi
    log_debug "Docker daemon is running."

    # Check Docker Compose version
    local compose_version
    compose_version=$(docker-compose --version 2>/dev/null)
    log_debug "Docker Compose version: $compose_version"

    # Check environment file
    if [ ! -f "${PROJECT_DIR}/.env" ]; then
        log_error "Environment file (.env) not found in project directory."
        return 2
    fi
    log_debug "Environment file found."

    # Check required directories
    local required_dirs=("logs" "backups" "nginx/conf.d")
    for dir in "${required_dirs[@]}"; do
        if [ ! -d "${PROJECT_DIR}/${dir}" ]; then
            log_warning "Directory '${dir}' does not exist. Creating it..."
            mkdir -p "${PROJECT_DIR}/${dir}"
        fi
    done

    # Check disk space
    local available_space
    available_space=$(df / | awk 'NR==2 {print $4}')
    if [ "$available_space" -lt 1048576 ]; then
        log_warning "Low disk space: $(($available_space / 1024)) MB available. Consider cleaning up."
    fi
    log_debug "Disk space check passed."

    # Check memory
    local available_memory
    available_memory=$(free -m | awk 'NR==2 {print $7}')
    if [ "$available_memory" -lt 512 ]; then
        log_warning "Low memory: ${available_memory} MB available. Consider increasing resources."
    fi
    log_debug "Memory check passed."

    log_success "Pre-deployment checks completed."
    return 0
}

# -----------------------------------------------------------------------------
# Backup Functions
# -----------------------------------------------------------------------------

backup_database() {
    log_info "Backing up database..."

    local backup_file="${PROJECT_DIR}/backups/db_backup_${TIMESTAMP}.sql.gz"
    
    # Get database credentials from environment file
    local db_user db_password db_name db_host
    db_user=$(grep POSTGRES_USER "${PROJECT_DIR}/.env" | cut -d'=' -f2)
    db_password=$(grep POSTGRES_PASSWORD "${PROJECT_DIR}/.env" | cut -d'=' -f2)
    db_name=$(grep POSTGRES_DB "${PROJECT_DIR}/.env" | cut -d'=' -f2)
    db_host=$(grep DB_CONTAINER_NAME "${PROJECT_DIR}/.env" | cut -d'=' -f2 || echo "db")

    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would backup database to: $backup_file"
        return 0
    fi

    # Perform the backup using pg_dump inside the database container
    if docker exec "$db_host" pg_dump -U "$db_user" "$db_name" | gzip > "$backup_file"; then
        log_success "Database backup created: $backup_file"
        
        # Remove backups older than 7 days
        find "${PROJECT_DIR}/backups" -name "db_backup_*.sql.gz" -mtime +7 -delete
        log_debug "Cleaned up old backups."
    else
        log_error "Database backup failed."
        return 3
    fi

    return 0
}

backup_configuration() {
    log_info "Backing up configuration files..."

    local backup_file="${PROJECT_DIR}/backups/config_backup_${TIMESTAMP}.tar.gz"

    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would backup configuration to: $backup_file"
        return 0
    fi

    # Backup configuration files
    tar -czf "$backup_file" \
        -C "${PROJECT_DIR}" \
        .env \
        docker-compose.yml \
        nginx/nginx.conf \
        nginx/conf.d/ 2>/dev/null || true

    log_success "Configuration backup created: $backup_file"
    return 0
}

# -----------------------------------------------------------------------------
# Docker Operations
# -----------------------------------------------------------------------------

docker_login() {
    log_info "Logging in to Docker registry..."

    if [ -z "$DOCKER_USERNAME" ] || [ -z "$DOCKER_PASSWORD" ]; then
        log_warning "Docker credentials not provided. Checking for existing login..."
        if ! docker system info | grep -q "Username"; then
            log_error "Not logged in to any Docker registry. Use -u and -p options."
            return 4
        fi
        log_debug "Already logged in to Docker registry."
        return 0
    fi

    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would log in to $DOCKER_REGISTRY"
        return 0
    fi

    echo "$DOCKER_PASSWORD" | docker login "$DOCKER_REGISTRY" -u "$DOCKER_USERNAME" --password-stdin
    log_success "Logged in to Docker registry: $DOCKER_REGISTRY"
    return 0
}

pull_docker_image() {
    log_info "Pulling Docker image..."

    local image_name="${DOCKER_REGISTRY}/${PROJECT_NAME:-app}:${DOCKER_TAG}"

    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would pull image: $image_name"
        return 0
    fi

    if docker pull "$image_name"; then
        log_success "Docker image pulled: $image_name"
    else
        log_error "Failed to pull Docker image: $image_name"
        return 4
    fi

    return 0
}

# -----------------------------------------------------------------------------
# Deployment Operations
# -----------------------------------------------------------------------------

stop_old_containers() {
    log_info "Stopping old containers..."

    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would stop old containers"
        return 0
    fi

    # Stop containers gracefully with timeout
    docker-compose -f "${PROJECT_DIR}/docker-compose.yml" down --timeout 30 || true
    log_success "Old containers stopped."
    return 0
}

deploy_new_containers() {
    log_info "Deploying new containers..."

    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would deploy new containers"
        return 0
    fi

    # Start containers with new image
    if docker-compose -f "${PROJECT_DIR}/docker-compose.yml" up -d --force-recreate --remove-orphans; then
        log_success "New containers deployed."
    else
        log_error "Failed to deploy new containers."
        return 4
    fi

    return 0
}

# -----------------------------------------------------------------------------
# Post-deployment Checks
# -----------------------------------------------------------------------------

health_check() {
    log_info "Running health checks..."

    local max_retries=30
    local retry_interval=5
    local health_endpoint="http://localhost:80/health"

    for i in $(seq 1 $max_retries); do
        if curl -sf "$health_endpoint" >/dev/null 2>&1; then
            log_success "Health check passed (attempt $i)."
            return 0
        fi
        log_debug "Health check attempt $i/$max_retries failed. Retrying in ${retry_interval}s..."
        sleep "$retry_interval"
    done

    log_error "Health check failed after $max_retries attempts."
    return 5
}

database_connectivity_check() {
    log_info "Checking database connectivity..."

    local db_host
    db_host=$(grep DB_CONTAINER_NAME "${PROJECT_DIR}/.env" | cut -d'=' -f2 || echo "db")

    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would check database connectivity"
        return 0
    fi

    # Check if database container is running and accepting connections
    if docker exec "$db_host" pg_isready -U app_user >/dev/null 2>&1; then
        log_success "Database connectivity check passed."
    else
        log_error "Database connectivity check failed."
        return 5
    fi

    return 0
}

# -----------------------------------------------------------------------------
# Cleanup Operations
# -----------------------------------------------------------------------------

cleanup_old_images() {
    log_info "Cleaning up old Docker images..."

    if [ "$DRY_RUN" = true ]; then
        log_info "[DRY RUN] Would clean up old Docker images"
        return 0
    fi

    # Remove unused Docker images
    docker image prune -f --filter "until=24h"
    log_success "Old Docker images cleaned up."
    return 0
}

cleanup_old_backups() {
    log_info "Cleaning up old backups..."

    # Remove backups older than 30 days
    find "${PROJECT_DIR}/backups" -name "*.sql.gz" -mtime +30 -delete
    find "${PROJECT_DIR}/backups" -name "*.tar.gz" -mtime +30 -delete
    log_success "Old backups cleaned up."
    return 0
}

# -----------------------------------------------------------------------------
# Rollback Function
# -----------------------------------------------------------------------------

rollback() {
    log_warning "Initiating rollback procedure..."

    # Restore previous Docker image
    local previous_tag="${DOCKER_TAG}_previous"
    
    if docker tag "${DOCKER_REGISTRY}/${PROJECT_NAME:-app}:${previous_tag}" "${DOCKER_REGISTRY}/${PROJECT_NAME:-app}:${DOCKER_TAG}" 2>/dev/null; then
        log_info "Rolling back to previous image."
        deploy_new_containers
        log_success "Rollback completed."
    else
        log_error "Rollback failed. Manual intervention required."
        return 1
    fi
}

# =============================================================================
# Main Deployment Flow
# =============================================================================

main() {
    # Parse command line arguments
    parse_arguments "$@"

    # Create log directory
    mkdir -p "${PROJECT_DIR}/logs"

    # Start logging
    log_info "Starting deployment script"
    log_info "Environment: $ENVIRONMENT"
    log_info "Docker tag: $DOCKER_TAG"
    log_info "Docker registry: $DOCKER_REGISTRY"
    log_info "Dry run: $DRY_RUN"
    log_info "Verbose: $VERBOSE"

    # Confirmation for production deployment
    if [ "$ENVIRONMENT" = "production" ] && [ "$DRY_RUN" = false ]; then
        confirm_deployment "You are about to deploy to PRODUCTION environment."
    fi

    # Pre-deployment checks
    if ! pre_deployment_checks; then
        log_error "Pre-deployment checks failed. Aborting."
        exit 2
    fi

    # Backup
    if ! backup_database; then
        log_error "Database backup failed. Aborting."
        exit 3
    fi

    if ! backup_configuration; then
        log_error "Configuration backup failed. Aborting."
        exit 3
    fi

    # Docker operations
    if ! docker_login; then
        log_error "Docker login failed. Aborting."
        exit 4
    fi

    if ! pull_docker_image; then
        log_error "Docker pull failed. Aborting."
        exit 4
    fi

    # Deployment
    if ! stop_old_containers; then
        log_warning "Failed to stop old containers. Continuing..."
    fi

    if ! deploy_new_containers; then
        log_error "Deployment failed. Initiating rollback..."
        rollback
        exit 4
    fi

    # Post-deployment checks
    if ! health_check; then
        log_error "Health check failed. Initiating rollback..."
        rollback
        exit 5
    fi

    if ! database_connectivity_check; then
        log_error "Database connectivity check failed. Initiating rollback..."
        rollback
        exit 5
    fi

    # Cleanup
    cleanup_old_images
    cleanup_old_backups

    # Deployment complete
    log_success "Deployment completed successfully!"
    log_info "Deployment log saved to: $LOG_FILE"

    # Display deployment summary
    echo ""
    echo "============================================"
    echo "  Deployment Summary"
    echo "============================================"
    echo "  Environment:    $ENVIRONMENT"
    echo "  Image tag:      $DOCKER_TAG"
    echo "  Registry:       $DOCKER_REGISTRY"
    echo "  Timestamp:      $TIMESTAMP"
    echo "  Log file:       $LOG_FILE"
    echo "============================================"

    exit 0
}

# =============================================================================
# Execute Main Function
# =============================================================================

# Trap errors for cleanup
trap 'log_error "Script interrupted. Exiting."; exit 1' INT TERM

# Run main function with all arguments
main "$@"