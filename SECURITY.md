# Security Policy

## Reporting a Vulnerability

If you discover a security or privacy issue in `real2dsim` (for example in the Cloudflare Worker, MCP endpoint, download link sealing, URDF/mesh parser, or policy runner), please **do not open a public GitHub issue**.

Instead, use GitHub's **Private Vulnerability Reporting** under the **Security** tab of `https://github.com/Jokejoker-designer/real2dsim`.

Please include:
- The affected component and commit hash
- Minimal steps to reproduce
- The potential impact

Reports are acknowledged as soon as possible (typically within 72 hours) and fixes are published once verified.

## Scope & Privacy Guarantees

- All MuJoCo simulation, URDF loading, ONNX/PyTorch policy inference, sensor raycasting, and custom map viewing run locally in the visitor's browser.
- The server (`/mcp`, `/api/pass`, `/api/download`) stores no user accounts, URDFs, policies, or personal records. Download links and `rules_token` values are statelessly sealed with AES-256-GCM (10-minute expiry), and query strings are redacted from edge logs.
