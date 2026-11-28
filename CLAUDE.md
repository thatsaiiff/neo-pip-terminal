# CLAUDE.md — Neo PIP Terminal Project Guide

## 1. Project Overview & Architecture

Neo PIP Terminal is a high-performance, low-latency trading terminal supporting **Kotak Neo (Indian equities & F&O)** and **Forex pairs (EURUSD, GBPUSD, USDJPY, XAUUSD)** with real-time TradingView lightweight charting.

* **Backend Engine**: FastAPI (`app/main.py`) with a native Rust PyO3 order execution module (`rust/src/lib.rs` compiled to `app/execution/_neo_exec.abi3.so`).
* **Frontend**: Vanilla JavaScript (`app/static/chart.js`, `app/static/app.js`) with TradingView Lightweight Charts, responsive desktop/mobile viewports, and sub-5ms WebSocket quote delivery.
* **Authentication**: 30-day persistent session token (`neo_session`) stored in localStorage and cookies. The admin account `@osaifala` is unconditionally granted `is_admin = True`.
* **Deployments**:
  - **Production VM**: `92.4.87.82` (Oracle Cloud Ubuntu 24.04 x86_64) running Caddy TLS reverse proxy and `neo-pip-backend` Docker container.
  - **Edge Host**: `https://neo-pip-terminal.vercel.app` (proxies `/api/*` to the VM backend).

---

## 2. Essential Commands

### Testing & Quality Gates
```bash
# Run complete unit test suite (100 tests)
.venv/bin/pytest -q

# Run specific test file
.venv/bin/pytest tests/test_api.py -v
```

### Local Development Server
```bash
# Start backend server
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### Rust PyO3 Cross-Compilation (Linux x86_64)
```bash
# Invariant: Never copy macOS arm64 binaries to the Linux VM.
# Use Docker multi-stage build to cross-compile for linux/amd64:
docker build --target rust-builder --platform linux/amd64 -t neo-rust-builder .
docker create --name tmp-builder neo-rust-builder
docker cp tmp-builder:/build/rust/target/release/libneo_exec.so ./_neo_exec.abi3.so
docker rm tmp-builder
```

---

## 3. Critical Architecture Invariants

1. **Fail-Closed Order Gate**: In `app/main.py`, `is_rust_execution_available()` checks for the presence of `_neo_exec`. If the binary fails to import (e.g. wrong ELF architecture), all order endpoints reject with HTTP 503.
2. **Kotak Neo Tick Size**: Indian exchange orders enforce strict `0.05` tick size rounding.
3. **Paper Trading Margin Formula**:
   $$\text{available\_margin} = \max(0.0, \text{base\_balance} + \text{realised\_net\_pnl} - \text{margin\_utilized})$$
   Ensure `base_balance` is adjusted if past test losses deplete available margin below $0.00.
4. **Zero Viewport Blur / Lockout**: The chart workspace and trading ticket must remain crisp and interactive. Never add `filter: blur(...)` or `pointer-events: none` to the body or main canvas during unauthenticated or guest sessions.
5. **Admin Access Invariant**: User `osaifala` (password `saif7243`) must always have `is_admin = True` in both `/api/auth/signin` and `/api/auth/login`.

---

## 4. Skills & Agent Interoperability

Agent skills are located in [`.agents/skills/`](file:///Users/saif/Downloads/PropDesk/neo-pip-terminal/.agents/skills) and mirrored in [`.claude/skills/`](file:///Users/saif/Downloads/PropDesk/neo-pip-terminal/.claude/skills) for Claude Code.
