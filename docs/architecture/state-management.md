# State Management

State in `.zk-state/` must be managed carefully when keys or contracts change:
> use env `ZK_STATE_DIR` to override

| Action                                    | Files to Delete              | Reason                                                         |
| ----------------------------------------- | ---------------------------- | -------------------------------------------------------------- |
| Regenerate holder key (`pnpm cli keygen`) | `.zk-state/credentials.json` | Old credentials are signed for the old holderPublicKey         |
| Regenerate issuer key (change `.env`)     | All files in `.zk-state/`    | All credentials are signed with the old issuer key             |
| Deploy new contract (mode http)           | `.zk-state/challenges.json`  | Challenges are bound to the old contract address on blockchain |

For a clean setup:
```powershell
Remove-Item .zk-state\* -Recurse -Force
pnpm cli keygen
pnpm cli register-issuer  # if using mode http
```

See [walkthrough.md](../ui/walkthrough.md#6-manajemen-state-zk-state) for detailed guidance.

Run the CLI end-to-end test (real proofs, in-process Hardhat):

```bash
pnpm test:e2e
```

Run the full flow CLI script (sequential terminal commands):

```bash
pnpm test:cli-full-flow
```

This script runs all CLI commands sequentially through the terminal:
1. `keygen` - Generate holder key pair
2. `register-issuer` - Register issuer on-chain
3. `issue` - Issue a credential
4. `issuer-info` - Show issuer info
5. `credentials --mine` - List credentials
6. `challenge` - Issue a challenge
7. `challenges` - List challenges
8. `prove` - Generate a proof
9. `verify` - Verify the proof
10. `features` - Show feature flags
11. Replay protection test (verifies the same proof is rejected)
12. Threshold validation test (verifies threshold above GPA is rejected)

**Prerequisites:**
- Local Hardhat node running (`pnpm chain:node` in a separate terminal)
- Contracts deployed (`pnpm chain:deploy`)
- ZK setup complete (`pnpm setup:zk`)
- `.env` configured with issuer private key and contract addresses
