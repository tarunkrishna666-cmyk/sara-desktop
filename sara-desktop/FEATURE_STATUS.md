# SARA Desktop 0.2 — Feature Status & Setup Guide

Developed by one independent developer.

## Feature Status

| Capability | Status | Notes |
|---|---|---|
| Tauri 2 + React 18 + Vite UI Shell (10 sections, Dark/Light/System themes, responsive drawer) | VERIFIED | `npm ci`, `npm run typecheck`, and `npm run build` pass |
| SARA Orb (`SaraOrb.tsx`, 6 states, reduced-motion, accessible) | VERIFIED | States reflect live engine/error/disconnected status |
| Python Engine WebSocket Server (`ws://127.0.0.1:8765/v1/session`, `session.create`, `input.text.append`, `computer.input.nack`, `FREEFALL_EXIT_WITH_APP=1` stdin-EOF exit) | VERIFIED | Tested live against `.venv\Scripts\python.exe` and `tests/test_server.py` |
| Rust Engine Supervisor, Process Cleanup, `KillSwitch` & `mem_pair()` tests | IMPLEMENTED, NOT VERIFIED | `engine.rs` & `lib.rs` updated; requires Rust/MSVC CI (`cargo test`, `cargo check`) |
| Windows `0.2` Installer & End-to-End Tauri Launch | BLOCKED | Local machine lacks Rust/Cargo/MSVC (~380 MB free on C:); requires GitHub Actions Windows CI |
| Live LLM Chat Responses | BLOCKED | Requires `OPENROUTER_API_KEY` (or configured provider key) in the backend environment |
| Voice / Microphone Capture / Push-to-Talk | NOT IMPLEMENTED | Disabled in UI; requires native audio capture & OS permission integration |
| Screen Capture (`FrameGuard`) & Accessibility Tree Bridge | NOT IMPLEMENTED | Off by default; requires `clients/windows` `[lib]` bridge |
| Camera Access & Hand Gesture Recognition | NOT IMPLEMENTED | Disabled by default; requires explicit camera permission & vision pipeline |

## Development Setup

1. Activate or use the repository Python environment (`.venv\Scripts\python.exe` with `freefall` installed).
2. Set provider credentials in your local shell environment (never commit keys or `.env` files), e.g.:
   ```powershell
   $env:OPENROUTER_API_KEY = "<your-key>"
   ```
3. Build the frontend:
   ```powershell
   Set-Location sara-desktop
   npm ci
   npm run typecheck
   npm run build
   ```

## Windows Installation & Runtime Notes

- The current Windows MSI/NSIS installers do **not** bundle a self-contained Python runtime.
- At runtime, `sara-desktop` resolves Python in this order (validating `import freefall.cli`):
  1. `SARA_PYTHON` environment variable
  2. Repository `.venv\Scripts\python.exe` (development builds)
  3. `%LOCALAPPDATA%\SARA\freefall-venv\Scripts\python.exe` (installed app environment)
  4. System `python` on `PATH`
- **Troubleshooting:** If connection fails with `missing_key`, set `OPENROUTER_API_KEY` in the environment before launching SARA Desktop. If Python is not found, set `SARA_PYTHON` or provision `%LOCALAPPDATA%\SARA\freefall-venv`.

## Testing Commands

- Frontend: `npm ci; npm run typecheck; npm run build`
- Python server & CI gates: `.venv\Scripts\python.exe -m pytest tests\test_server.py tests\test_ci_gate.py -q`
- Rust (in CI or with Rust + MSVC installed): `cargo test --manifest-path sara-desktop/src-tauri/Cargo.toml`
