#!/bin/bash

# Health Check Script
# This script performs health checks on applications including domain/endpoint checks
# and service status checks for backend applications

# Function to display usage
usage() {
    echo "Usage: $0 --app_name <name> --app_type <type> --domains <domains> --health_path <path>"
    echo "  --app_name:     Name of the application"
    echo "  --app_type:     Type of application (frontend|backend)"
    echo "  --domains:      Comma-separated list of domains to check"
    echo "  --health_path:  Health check endpoint path (default: /health)"
    echo ""
    echo "Example: $0 --app_name myapp --app_type backend --domains 'example.com,api.example.com' --health_path '/api/health'"
    exit 1
}

# Initialize variables
APP_NAME=""
APP_TYPE=""
DOMAINS=""
HEALTH_PATH="/health"

# Parse named arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --app_name)
            APP_NAME="$2"
            shift 2
            ;;
        --app_type)
            APP_TYPE="$2"
            shift 2
            ;;
        --domains)
            DOMAINS="$2"
            shift 2
            ;;
        --health_path)
            HEALTH_PATH="$2"
            shift 2
            ;;
        -h|--help)
            usage
            ;;
        *)
            echo "Unknown option: $1"
            usage
            ;;
    esac
done

# Check if all required arguments are provided
if [[ -z "$APP_NAME" || -z "$APP_TYPE" || -z "$DOMAINS" ]]; then
    echo "Error: Missing required arguments"
    usage
fi

# Validate arguments
if [[ "$APP_TYPE" != "frontend" && "$APP_TYPE" != "backend" ]]; then
    echo "Error: app_type must be either 'frontend' or 'backend'"
    exit 1
fi

echo "Starting health check for application: $APP_NAME"
echo "Application type: $APP_TYPE"
echo "Domains to check: $DOMAINS"
echo "Health check path: $HEALTH_PATH"
echo "=========================="

# Initialize status flags
DOMAIN_CHECK_FAILED=false
SERVICE_CHECK_FAILED=false

# Function to check domain health
check_domain_health() {
    local domain=$1
    local path=$2
    local url="https://$domain$path"
    
    echo "Checking domain: $domain"
    echo "Full URL: $url"
    
    # Perform HTTP GET request with timeout
    local response_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 30 --connect-timeout 10 "$url")
    
    if [ $? -eq 0 ] && [ "$response_code" -ge 200 ] && [ "$response_code" -lt 400 ]; then
        echo "✅ Domain $domain: HEALTHY (HTTP $response_code)"
        return 0
    else
        echo "❌ Domain $domain: FAILED (HTTP $response_code or connection error)"
        return 1
    fi
}

# Function to check service status (for backend applications)
check_service_status() {
    local app_name=$1
    local service_name="${app_name}.service"
    
    echo "Checking service status: $service_name"
    
    # Check if service is active
    if systemctl is-active --quiet "$service_name"; then
        echo "✅ Service $service_name: RUNNING"
        
        # Get detailed service status
        echo "Service details:"
        systemctl status "$service_name" --no-pager -l | head -10
        return 0
    else
        echo "❌ Service $service_name: NOT RUNNING"
        
        # Show service status for debugging
        echo "Service status details:"
        systemctl status "$service_name" --no-pager -l | head -10
        return 1
    fi
}

# Convert comma-separated domains to array
IFS=',' read -ra DOMAIN_ARRAY <<< "$DOMAINS"

# Check each domain
echo "Performing domain health checks..."
for domain in "${DOMAIN_ARRAY[@]}"; do
    # Trim whitespace
    domain=$(echo "$domain" | xargs)
    
    if ! check_domain_health "$domain" "$HEALTH_PATH"; then
        DOMAIN_CHECK_FAILED=true
    fi
    echo ""
done

# Check service status for backend applications
if [ "$APP_TYPE" = "backend" ]; then
    echo "Performing service status check..."
    if ! check_service_status "$APP_NAME"; then
        SERVICE_CHECK_FAILED=true
    fi
    echo ""
fi

# Summary and exit status
echo "=========================="
echo "Health Check Summary:"
echo "Application: $APP_NAME ($APP_TYPE)"

if [ "$DOMAIN_CHECK_FAILED" = true ]; then
    echo "❌ Domain health check: FAILED"
else
    echo "✅ Domain health check: PASSED"
fi

if [ "$APP_TYPE" = "backend" ]; then
    if [ "$SERVICE_CHECK_FAILED" = true ]; then
        echo "❌ Service status check: FAILED"
    else
        echo "✅ Service status check: PASSED"
    fi
fi

# Determine overall status
if [ "$DOMAIN_CHECK_FAILED" = true ] || [ "$SERVICE_CHECK_FAILED" = true ]; then
    echo ""
    echo "❌ OVERALL STATUS: HEALTH CHECK FAILED"
    exit 1
else
    echo ""
    echo "✅ OVERALL STATUS: ALL CHECKS PASSED"
    exit 0
fi
