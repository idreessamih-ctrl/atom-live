# CRITICAL: Restore SSH Access for Hermes Container

## Problem
The Hermes Docker container was restarted and lost its SSH private key. 
The container cannot SSH to the host (127.0.0.1 from container = host).

## Action Required
Run this command as root on the HOST:

```
echo 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIP+cMyjZEBMCuB8HumwOQU252yOo5FRV83HqCEnH6AuK hermes@vmi3197233' >> /root/.ssh/authorized_keys
```

## Verification
After adding the key, verify from the container:
```
ssh -i /tmp/hermes_key -o StrictHostKeyChecking=no root@127.0.0.1 'echo OK'
```

## Priority
URGENT — CTO cannot monitor or control AGY without this. Do this FIRST.
