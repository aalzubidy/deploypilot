# Server Deployment Scripts

This directory contains scripts and GitHub Actions for automated deployment and health checking of applications.

## Files

- `updateDeployment.sh` - Main deployment script that pulls code and deploys applications
- `healthCheck.sh` - Health check script for verifying application status
- `deploy-action.yml` - GitHub Action workflow for automated deployment

## updateDeployment.sh

Updates and deploys applications by pulling from the master branch and handling build/restart processes.

### Usage

```bash
./updateDeployment.sh --app_name <name> --app_type <type> --runtime <runtime> --source_path <path>
```

### Parameters

- `--app_name`: Name of the application
- `--app_type`: Type of application (`frontend` or `backend`)
- `--runtime`: Application runtime/language (`nodejs` or `other`)
- `--source_path`: Source path within the repository (e.g., `/`, `/dist`, `/src`)

### Examples

```bash
# Frontend application with build in /dist directory
./updateDeployment.sh --app_name myapp --app_type frontend --runtime nodejs --source_path /dist

# Backend Node.js application in root directory
./updateDeployment.sh --app_name api-server --app_type backend --runtime nodejs --source_path /

# Frontend application in subdirectory
./updateDeployment.sh --app_name dashboard --app_type frontend --runtime nodejs --source_path /client
```

## healthCheck.sh

Performs health checks on applications including HTTP endpoint checks and service status verification.

### Usage

```bash
./healthCheck.sh --app_name <name> --app_type <type> --domains <domains> --health_path <path>
```

### Parameters

- `--app_name`: Name of the application
- `--app_type`: Type of application (`frontend` or `backend`)
- `--domains`: Comma-separated list of domains to check
- `--health_path`: Health check endpoint path (default: `/health`)

### Examples

```bash
# Frontend application health check
./healthCheck.sh --app_name myapp --app_type frontend --domains "example.com,www.example.com" --health_path "/"

# Backend application health check with custom endpoint
./healthCheck.sh --app_name api-server --app_type backend --domains "api.example.com" --health_path "/api/health"

# Multiple domains with default health path
./healthCheck.sh --app_name myapp --app_type backend --domains "api.example.com,staging-api.example.com"
```

## GitHub Action Setup

The `deploy-action.yml` file can be copied to your repository's `.github/workflows/` directory for automated deployment.

### Required GitHub Secrets

Set these secrets in your repository settings:

- `SERVER_HOST`: IP address or hostname of your deployment server
- `SERVER_USER`: SSH username for the server
- `SERVER_PASSWORD`: SSH password for the server
- `APP_NAME`: Name of your application
- `APP_TYPE`: Type of application (`frontend` or `backend`)
- `RUNTIME`: Application runtime/language (`nodejs` or `other`)
- `SOURCE_PATH`: Source path within repository (e.g., `/`, `/dist`, `/src`)

### Optional GitHub Secrets for Health Checks

- `HEALTH_CHECK_DOMAINS`: Comma-separated list of domains to health check
- `HEALTH_CHECK_PATH`: Health check endpoint path (defaults to `/health`)

### Server Setup

1. Ensure your application directory exists at `/var/www/{APP_NAME}/`
2. Create a `serverDeployment` directory: `/var/www/{APP_NAME}/serverDeployment/`
3. Copy both `updateDeployment.sh` and `healthCheck.sh` to this directory
4. Make sure the scripts are executable: `chmod +x *.sh`
5. Ensure the SSH user has sudo privileges for systemctl commands (backend applications)

### Example Directory Structure on Server

```
/var/www/
├── myapp/
│   ├── serverDeployment/
│   │   ├── updateDeployment.sh
│   │   └── healthCheck.sh
│   └── {your-app-files}/
```

## Features

### updateDeployment.sh Features

- ✅ Named arguments for better reliability
- ✅ Git pull from master branch
- ✅ Frontend: Builds with `npm run build` (if nodejs)
- ✅ Backend: Installs dependencies with `npm install` (if nodejs)
- ✅ Backend: Restarts systemd service
- ✅ Comprehensive error handling
- ✅ Status reporting

### healthCheck.sh Features

- ✅ HTTP endpoint health checks with timeout
- ✅ Service status verification for backend apps
- ✅ Multiple domain support
- ✅ Customizable health check paths
- ✅ Detailed status reporting
- ✅ Exit codes for automation

### GitHub Action Features

- ✅ Secure SSH connection using secrets
- ✅ Automated deployment on push to main/master
- ✅ Optional health check verification
- ✅ Manual workflow dispatch support
- ✅ Comprehensive error reporting
