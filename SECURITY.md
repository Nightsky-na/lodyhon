# Security Policy

## Reporting a Vulnerability

Please **do not** open a public issue for security vulnerabilities.

Instead, report security issues privately through one of the following channels:
- **GitHub Security Advisories** (when the repository is hosted on GitHub — use the "Report a vulnerability" button in the Security tab).
- **Direct private contact** with the project maintainer.

When reporting, please include:
- A clear description of the issue and potential impact.
- Minimal steps to reproduce (or a proof of concept).
- Affected version(s) and MCP host/client environment, if relevant.

We aim to acknowledge reports promptly and coordinate a fix before public disclosure.

## Security & Privacy Model

`lodyhon` is designed to minimize exposure of personal financial information:

- **Stateless, stdio-only MCP server:** The server (`lodyhon-mcp`) communicates solely over standard input/output with the local MCP host. It does not persist user inputs to disk, does not store session state across calls, and makes no outbound network requests.
- **Local-only UI computation:** The interactive planner UI (`ui://lodyhon/planner`) is bundled into a single HTML file (`dist/ui/app.html`) and runs inside the MCP host's sandboxed iframe. Slider and number adjustments recompute locally in the iframe using the same engine (`src/engine.ts`) with no server round-trip.
- **Explicit file handling in the planner UI:** Files dropped into the planner (payslips, 50 ทวิ, ภ.ง.ด., or deduction receipts) stay in local browser memory and are **never** uploaded or transmitted anywhere until you explicitly click **ส่งไฟล์ให้ AI ช่วยกรอก** or **ส่งแผนนี้ให้ AI**. When sent:
  - Plain text / CSV files are read locally in the iframe (capped at 20,000 characters per file) and passed to the MCP host via `updateModelContext`.
  - Images and PDFs (≤ 5 MB) are forwarded as binary blocks **only** if the host advertises support in `hostCapabilities.updateModelContext`; otherwise only the file name and metadata are sent so the AI can ask you to attach the file directly in chat.
- **No external runtime data fetching:** Tax rules live in version-controlled source files (`src/rules/`). External links (such as `rd.go.th`) are reference links opened only if clicked by the user.
