# Security

## Model

Just The Tip is a **local** PulseChain tip-to-buzz app. It binds to `127.0.0.1` only. It does not hold private keys or custodial wallets. Public RPC is read-only for tip detection.

## Report a vulnerability

Email or open a private GitHub security advisory on [ihelpmaybe/Just-The-Tip](https://github.com/ihelpmaybe/Just-The-Tip). Do not file public issues for exploitable local-API findings until a patch lands.

## Scope

| In scope | Out of scope |
|----------|--------------|
| Local host API abuse from a malicious web page | Social engineering of tip jar addresses |
| XSS in OBS / tip-menu HTML surfaces | Physical access to the operator PC |
| Dependency CVEs in shipped `package-lock.json` | Third-party Lovense / Intiface / wallet apps |

## Operator notes

- Keep the app on loopback. Do not port-forward `:5193`.
- Review Dependabot PRs; there is no automerge.
- Treat exported tip-menu HTML as untrusted if it was edited outside this app.
