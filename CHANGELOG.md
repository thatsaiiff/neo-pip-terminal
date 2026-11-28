# CHANGELOG — Neo PIP Terminal

All notable changes, bug fixes, UI enhancements, and security hardening for the trading terminal application.

---

## [0.3.0] — 2026-11-29

### P0 Data & Logic Bug Fixes
- **Realised P&L Sign Formatting**: Fixed negative sign concatenation bug where `totalDayPnl` was rendering as `$-23526.63`. Values now format strictly with the sign before the currency symbol and full comma separation (`-$23,526.63`), unified across desktop and mobile.
- **Closed Positions vs. Trade History Counts**: Clarified the lifecycle distinction between "Closed Positions" (completed round-trip FIFO positions, e.g. 9 positions) and "Trade History" (raw execution ledger fills, e.g. 22 fills). Added explicit titles, tooltips, and sub-labels.
- **Lots vs. Units on Closed Trade Rows**: Standard forex pairs now render 100,000 units as `1 lot` (and fractional sub-lots as `0.50 lot`, `0.10 lot`) instead of raw numbers like `Entry 100000`. Verified zero-P&L execution closes format cleanly (`+$0.00`).
- **Currency Symbols per Asset Type**:
  - Forex pairs (`EURUSD`, `GBPUSD`, `AUDUSD`): Removed confusing `$` prefixes from quote rates, entries, and exits.
  - JPY pairs (`USDJPY`): Rendered with `¥` symbol (`¥159.572`).
  - Commodities & Crypto (`XAUUSD`, `BTCUSD`, `ETHUSD`, `XAGUSD`): Preserved `$` symbol with thousands grouping (`$59,505.48`, `$3,653.49`).
  - Indian contracts: Preserved `₹` symbol.
- **Watchlist Stale-Feed Warning & Last Updated Timestamp**:
  - Injected `#m-watchlist-feed-status` and `#m-watchlist-feed-time` in the Watchlist header.
  - Displays real-time status pill: `Live (HH:MM:SS)` with green dot, or `Stale Feed (HH:MM:SS) · Fallback` with amber dot when fallback or cached quotes are detected.

---

### P0 Security Hardening
- **Encrypted Secrets Storage at Rest**:
  - Implemented authenticated encryption (HMAC-SHA256 authenticated nonced cipher stream) in `app/main.py`.
  - Sensitive settings (Kotak Neo Consumer Key, Upstox Token, TOTP, MPIN) are encrypted with `enc:v1:` format before writing to SQLite `app_settings`.
  - Removed MPIN re-entry requirement for authenticated admin API key rotation in `/api/settings/keys`.
  - Sanitized audit logs to completely strip raw keys, secrets, and auth tokens.
- **Server-Side Admin Control Gating**:
  - Enforced strict server-side authentication and role checks on API configuration endpoints.
  - Masked and hid admin-only banners and controls from non-admin client builds.
- **Login Handle Masking & Auto-Hide**:
  - Masked login handle by default (`••••••`).
  - Added temporary reveal toggle (`#m-btn-toggle-login-mask`) that auto-masks back to `••••••` after 5 seconds.
- **Hold-to-Confirm Emergency Kill Switch (1.2s)**:
  - Deduplicated emergency kill switch buttons: removed redundant kill button from the primary thumb dock.
  - Implemented hold-to-confirm 1.2-second hold gesture on `#btn-chart-kill-switch` with real-time progress bar fill, button label morphing (`HOLD KILL` -> `HOLDING...` -> `TRIGGERED!`), and haptic vibration feedback.

---

### P1 UI & Liquid Glass Redesign
- **Liquid Glass Aesthetic Integration**:
  - Integrated `liquidGL.js` (WebGPU/WebGL with pure CSS fallbacks).
  - Created `liquid-glass.css` defining glass design tokens and `#liquid-bg-mesh` with animated gradient mesh orbs.
  - Preserved raw candlestick canvas performance (zero refractive overhead over live TradingView canvas to maintain 60fps).
- **Header Overflow & Deduplication**:
  - Compacted header badges on 390x844 mobile viewports to prevent overflow.
  - Removed duplicate balance pills in Watchlist view (`Demo $9,537.24` duplicate removed).
- **Chart Axis & Price Overlaps**:
  - Adjusted candlestick `rightPriceScale` `scaleMargins: { top: 0.14, bottom: 0.24 }` to prevent top axis labels clipping under header.
  - Disabled `lastValueVisible` on the volume histogram series to eliminate the overlapping `450` green tag.
  - Unified live price line and bar close countdown into a single non-overlapping price tag.
- **Timeframe Scroll Hint**:
  - Added CSS gradient mask fade (`linear-gradient(to right, black calc(100% - 24px), transparent 100%)`) on `.ex-tf-group` to visually indicate horizontal scrollability.
- **LOTS Label Collision Fix**:
  - Redesigned `.m-dock-lots` with dedicated `-` and `+` stepper buttons (`.m-lots-step-btn`), distinct monospace input, and clean label positioning without border clipping.
- **Safe-Area Insets & Bottom Nav Padding**:
  - Added `padding-bottom: calc(88px + env(safe-area-inset-bottom, 20px))` on `.m-screen-scrollable` so scrollable views are not obscured behind the mobile bottom navigation bar or iOS home bar.
- **Modals 100dvh with Sticky Footers**:
  - Updated `#modal-api-keys` and profile cards with `max-height: calc(100dvh - 36px)`, internal scrolling, and sticky action footers (`.keys-sticky-footer`).
- **Profile Chimes Toggle**:
  - Replaced static refresh icon with an iOS-style toggle switch (`.m-chimes-switch`) reflecting live sound state.
- **Naming Consistency & Paper Trading Transparency**:
  - Renamed mobile tabs to "Positions" and "Profile".
  - Replaced promotional marketing claims ("Sub-30ms Instant", "Zero Brokerage") with transparent paper trading indicators ("Paper Simulation Engine", "Simulated F&O Execution").
- **Touch Targets & Contrast**:
  - Enforced minimum 44px touch targets across all mobile navigation items, chips, steppers, and mask toggles.
  - Verified WCAG AA contrast for text and badges against dark glass backgrounds.

---

### Automated Unit Testing & Edge Deployment
- **Unit Tests**:
  - Created `tests/test_formatters.py` containing 8 unit tests covering signed money formatting, asset currency symbols, lots vs units conversion, closed positions aggregation, and cipher encrypt/decrypt round-trips.
  - All 25 test cases across the test suite passed with zero errors (`pytest` 100% pass).
- **Vercel Edge Asset Packaging**:
  - Updated `scripts/build_vercel.js` to allowlist `formatters.js`, `liquid-glass.css`, `liquid-glass.js`, and `liquidGL.js` for edge builds.
  - Pushed to `origin main` for automatic Vercel edge deployment.
- **Oracle Cloud VM Deployment**:
  - Synced backend and frontend static assets to Ubuntu 24.04 VM (`92.4.87.82`).
  - Rebuilt and restarted `neo-pip-backend` Docker container.
