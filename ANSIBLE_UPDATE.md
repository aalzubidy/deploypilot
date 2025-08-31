# Updated Ansible Configuration Structure

## Overview
The Ansible playbook has been updated to use a single `info.json` file instead of separate `hosts.yml` and `vars.yml` files.

## Usage

### Basic Usage
```bash
cd /Users/aj/Projects/deploypilot
ansible-playbook ansible/main.yml -e info_file=ansible/info.json
```

### From the ansible directory
```bash
cd /Users/aj/Projects/deploypilot/ansible
ansible-playbook main.yml -e info_file=info.json
```

### With absolute path
```bash
ansible-playbook ansible/main.yml -e info_file=/path/to/your/info.json
```

## File Structure

The `info.json` file should contain:

- **hosts**: Array of server configurations
- **apps**: Array of application configurations  
- **system_configs**: Object with system-level settings

### Example info.json structure:
```json
{
  "hosts": [
    {
      "name": "server-name",
      "ip": "server-ip",
      "user": "username",
      "pass": "password",
      "become": true,
      "become_pass": "sudo-password",
      "ssh_common_args": "-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null"
    }
  ],
  "apps": [
    {
      "name": "app-name",
      "description": "App description",
      "application_type": "backend|static|frontend",
      // ... other app configuration
    }
  ],
  "system_configs": {
    "upgradeAllPackages": false,
    "caddy": false,
    "nodejs": false,
    "nodejs_version": 20,
    "python": false,
    "python_version": 3.9
  }
}
```

## Migration from old structure

The playbook automatically maps:
- `info.json.apps` → `applications` variable (for role compatibility)
- `info.json.system_configs` → `system_configs` variable (for role compatibility)
- `info.json.hosts` → dynamic inventory generation

## Testing Configuration

Use the test playbook to validate your configuration:
```bash
ansible-playbook ansible/test-config.yml -e info_file=ansible/info.json
```

## Benefits

1. **Single source of truth**: All configuration in one file
2. **Easier management**: No need to keep multiple files in sync
3. **JSON format**: More structured and easier to programmatically generate/modify
4. **Backward compatibility**: Existing roles work without modification
