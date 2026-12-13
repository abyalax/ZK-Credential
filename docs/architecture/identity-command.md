### Identity Commands (P13, requires `auth` feature flag)

The following commands are gated by the `auth` feature flag. Enable with `ZK_FEATURES=auth=on` and set
`ZK_JWT_SECRET` (see `.env.example`). The identity database lives in `.zk-state/identity.sqlite`.

| Command               | Role  | Flags                                         |
| --------------------- | ----- | --------------------------------------------- |
| `auth-secret`         | admin | none. Generate a random JWT secret (32 bytes) |
| `auth-migrate`        | admin | none. Apply identity database migrations      |
| `user-create`         | admin | `--username --role --password`                |
| `user-list`           | admin | none. List accounts without password hashes   |
| `user-set-role`       | admin | `--username --role`                           |
| `user-disable`        | admin | `--username`                                  |
| `user-enable`         | admin | `--username`                                  |
| `user-reset-password` | admin | `--username --password`                       |
| `session-revoke`      | admin | `--username`                                  |

**Setup:**
```powershell
# Generate JWT secret
$env:ZK_JWT_SECRET = (pnpm cli auth-secret).Split('=')[1]

# Enable auth feature
$env:ZK_FEATURES = "auth=on"

# Run migrations
pnpm cli auth-migrate

# Create first admin user
pnpm cli user-create --username admin --role admin --password "000000000000"
```