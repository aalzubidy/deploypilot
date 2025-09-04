#!/bin/bash

# Update Deployment Script
# This script pulls the latest code from master branch and handles deployment
# based on application type and environment

# Function to display usage
usage() {
    echo "Usage: $0 --app_name <name> --app_type <type> --runtime <runtime> --source_path <path>"
    echo "  --app_name:     Name of the application"
    echo "  --app_type:     Type of application (frontend|backend)"
    echo "  --runtime:      Application runtime/language (nodejs|other)"
    echo "  --source_path:  Source path within the repository (e.g., /, /dist, /src)"
    echo ""
    echo "Example: $0 --app_name myapp --app_type frontend --runtime nodejs --source_path /dist"
    exit 1
}

# Initialize variables
APP_NAME=""
APP_TYPE=""
RUNTIME=""
SOURCE_PATH=""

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
        --runtime)
            RUNTIME="$2"
            shift 2
            ;;
        --source_path)
            SOURCE_PATH="$2"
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
if [[ -z "$APP_NAME" || -z "$APP_TYPE" || -z "$RUNTIME" || -z "$SOURCE_PATH" ]]; then
    echo "Error: Missing required arguments"
    usage
fi

# Validate arguments
if [[ "$APP_TYPE" != "frontend" && "$APP_TYPE" != "backend" ]]; then
    echo "Error: app_type must be either 'frontend' or 'backend'"
    exit 1
fi

# Navigate to parent directory
cd ..

# Get the current directory name (this will be the repository name)
REPO_DIR=$(basename "$PWD")

echo "Starting deployment update for application: $APP_NAME"
echo "Application type: $APP_TYPE"
echo "Runtime: $RUNTIME"
echo "Source path: $SOURCE_PATH"
echo "Repository directory: $REPO_DIR"
echo "Current working directory: $PWD"

# Pull latest changes from master branch
echo "Pulling latest changes from master branch..."
git pull origin master

if [ $? -ne 0 ]; then
    echo "Error: Failed to pull from master branch"
    exit 1
fi

echo "Successfully pulled latest changes"

# Handle frontend applications
if [ "$APP_TYPE" = "frontend" ]; then
    echo "Processing frontend application..."
    
    # Navigate to the working directory (repo + source path)
    WORKING_DIR="${REPO_DIR}${SOURCE_PATH}"
    
    # Remove leading slash if source path starts with /
    if [[ "$SOURCE_PATH" == /* ]]; then
        WORKING_DIR="${REPO_DIR}${SOURCE_PATH}"
    else
        WORKING_DIR="${REPO_DIR}/${SOURCE_PATH}"
    fi
    
    echo "Navigating to working directory: $WORKING_DIR"
    cd "$WORKING_DIR"
    
    if [ $? -ne 0 ]; then
        echo "Error: Failed to navigate to $WORKING_DIR"
        exit 1
    fi
    
    # Run npm build if runtime is nodejs
    if [ "$RUNTIME" = "nodejs" ]; then
        echo "Running npm run build..."
        npm run build
        
        if [ $? -ne 0 ]; then
            echo "Error: npm run build failed"
            exit 1
        fi
        
        echo "Frontend build completed successfully"
    fi

# Handle backend applications
elif [ "$APP_TYPE" = "backend" ]; then
    echo "Processing backend application..."
    
    # Navigate to the working directory (repo + source path)
    WORKING_DIR="${REPO_DIR}${SOURCE_PATH}"
    
    # Remove leading slash if source path starts with /
    if [[ "$SOURCE_PATH" == /* ]]; then
        WORKING_DIR="${REPO_DIR}${SOURCE_PATH}"
    else
        WORKING_DIR="${REPO_DIR}/${SOURCE_PATH}"
    fi
    
    echo "Navigating to working directory: $WORKING_DIR"
    cd "$WORKING_DIR"
    
    if [ $? -ne 0 ]; then
        echo "Error: Failed to navigate to $WORKING_DIR"
        exit 1
    fi
    
    # Run npm install if runtime is nodejs
    if [ "$RUNTIME" = "nodejs" ]; then
        echo "Running npm install..."
        npm install
        
        if [ $? -ne 0 ]; then
            echo "Error: npm install failed"
            exit 1
        fi
        
        echo "Dependencies installed successfully"
    fi
    
    # Restart the service
    SERVICE_NAME="${APP_NAME}.service"
    echo "Restarting service: $SERVICE_NAME"
    
    sudo systemctl restart "$SERVICE_NAME"
    
    if [ $? -ne 0 ]; then
        echo "Error: Failed to restart service $SERVICE_NAME"
        exit 1
    fi
    
    echo "Service $SERVICE_NAME restarted successfully"
    
    # Check service status
    echo "Checking service status..."
    sudo systemctl status "$SERVICE_NAME" --no-pager
fi

echo "Deployment update completed successfully!"
echo "Application: $APP_NAME"
echo "Type: $APP_TYPE"
echo "Runtime: $RUNTIME"
echo "Final working directory: $PWD"
