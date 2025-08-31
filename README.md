# DeployPilot

Simple Ansible playbook to deploy and configure servers from a vars file.

## Files

- `ansible/vars.yml` - Server definitions and configuration
- `ansible/main.yml` - Main playbook that loads vars and runs appropriate roles
- `roles/debian/` - Tasks for Debian/Ubuntu systems (apt)
- `roles/rpm/` - Tasks for RHEL/CentOS/Fedora systems (yum/dnf)

## Usage

```bash
ansible-playbook ansible/main.yml -i ansible/hosts.yml
```

## Configuration

Edit `ansible/vars.yml` to add your servers:

```yaml
servers:
  - name: my-server
    ip: "192.168.1.100"
    user: "root"
    password: "password"  # or use key_path: "/path/to/key"
    become: true
```

## What it does

1. Adds servers from vars.yml to dynamic inventory
2. Detects OS family (Debian vs RPM)
3. Runs appropriate role (debian or rpm)
4. Installs common packages and updates cache
5. Verifies connectivity

Simple and clean.

Quick start (zsh):

1. Install Ansible if you don't have it:

```bash
# system-wide via pip
python3 -m pip install --user ansible
```

2. Run the playbook (inventory is just localhost for the first play):

```bash
ansible-playbook ansible/playbook.yml -i localhost,
```

Notes:
- `vars.yml` uses YAML format. Servers should include either `password` or `key_path` for authentication.
- This repo stores example secrets in plaintext. For real secrets, use `ansible-vault` to encrypt `vars.yml`.
