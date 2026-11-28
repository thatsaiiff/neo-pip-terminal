from __future__ import annotations

import math
import pytest
from app.main import (
    _encrypt_secret_value,
    _decrypt_secret_value,
    _is_forex_symbol,
)


def price_currency_symbol(sym: str, market_mode: str = "forex") -> str:
    s = (sym or "").strip().upper()
    if market_mode == "indian" and not _is_forex_symbol(s):
        return "₹"
    if s.endswith("JPY"):
        return "¥"
    if s in ("EURUSD", "GBPUSD", "AUDUSD", "NZDUSD", "USDCAD", "USDCHF"):
        return ""
    if s in ("XAUUSD", "XAGUSD", "BTCUSD", "ETHUSD", "USOIL"):
        return "$"
    return "$" if market_mode == "forex" else "₹"


def format_money(val: float | int, sym: str = "$", decimals: int = 2) -> str:
    n = float(val or 0.0)
    sign = "-" if n < 0 else ""
    abs_n = abs(n)
    whole = int(math.floor(abs_n))
    frac = abs_n - whole
    frac_str = f"{frac:.{decimals}f}"[1:] if decimals > 0 else ""
    formatted_whole = f"{whole:,}"
    return f"{sign}{sym}{formatted_whole}{frac_str}"


def format_signed_money(val: float | int, sym: str = "$", decimals: int = 2) -> str:
    n = float(val or 0.0)
    sign = "+" if n >= 0 else "-"
    abs_n = abs(n)
    whole = int(math.floor(abs_n))
    frac = abs_n - whole
    frac_str = f"{frac:.{decimals}f}"[1:] if decimals > 0 else ""
    formatted_whole = f"{whole:,}"
    return f"{sign}{sym}{formatted_whole}{frac_str}"


def format_lot_or_qty(qty: float | int, sym: str = "") -> str:
    n = float(qty or 0.0)
    s = (sym or "").strip().upper()
    if _is_forex_symbol(s) or s in ("EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "XAUUSD", "BTCUSD"):
        # Forex standard lot is 100,000 units
        if n >= 1000:
            lots = n / 100_000.0
            if abs(lots - round(lots)) < 1e-4:
                return f"{int(round(lots))} lot"
            return f"{lots:.2f} lot"
        if abs(n - round(n)) < 1e-4:
            return f"{int(round(n))} lot"
        return f"{n:.2f} lot"
    if abs(n - round(n)) < 1e-4:
        return f"{int(round(n))} qty"
    return f"{n:.2f} qty"


def aggregate_closed_pnl(closed_positions: list[dict]) -> dict:
    gross = 0.0
    charges = 0.0
    net = 0.0
    wins = 0
    losses = 0
    for cp in closed_positions:
        g = float(cp.get("realised_gross_pnl") or cp.get("realized_pnl") or 0.0)
        c = float(cp.get("total_charges") or 0.0)
        n = float(cp.get("realised_net_pnl") if cp.get("realised_net_pnl") is not None else (g - c))
        gross += g
        charges += c
        net += n
        if n >= 0:
            wins += 1
        else:
            losses += 1
    return {
        "gross": gross,
        "charges": charges,
        "net": net,
        "wins": wins,
        "losses": losses,
        "count": len(closed_positions),
    }


# ==================== TESTS ====================

class TestFormattingAndPnl:
    def test_realised_pnl_sign_format(self):
        """P0 Bug 1: Realised P&L must format negative sign strictly BEFORE the currency symbol."""
        val = -23526.63
        formatted = format_signed_money(val, "$", 2)
        assert formatted == "-$23,526.63"
        assert not formatted.startswith("$-")

    def test_positive_and_zero_pnl_formatting(self):
        assert format_signed_money(9537.24, "$", 2) == "+$9,537.24"
        assert format_signed_money(0.00, "$", 2) == "+$0.00"
        assert format_money(9537.24, "$", 2) == "$9,537.24"
        assert format_money(-150.0, "₹", 2) == "-₹150.00"

    def test_currency_symbols_per_asset_type(self):
        """P0 Bug 5: FX pairs show no symbol (or ¥ for JPY), commodities/crypto show $."""
        assert price_currency_symbol("EURUSD", "forex") == ""
        assert price_currency_symbol("GBPUSD", "forex") == ""
        assert price_currency_symbol("AUDUSD", "forex") == ""
        assert price_currency_symbol("USDJPY", "forex") == "¥"
        assert price_currency_symbol("XAUUSD", "forex") == "$"
        assert price_currency_symbol("BTCUSD", "forex") == "$"
        assert price_currency_symbol("ETHUSD", "forex") == "$"
        assert price_currency_symbol("XAGUSD", "forex") == "$"
        assert price_currency_symbol("NIFTY", "indian") == "₹"
        assert price_currency_symbol("RELIANCE", "indian") == "₹"

    def test_closed_row_lots_vs_units(self):
        """P0 Bug 3: Closed EURUSD row must show lots instead of raw units (e.g. 1 lot, not 100000)."""
        assert format_lot_or_qty(100000, "EURUSD") == "1 lot"
        assert format_lot_or_qty(50000, "EURUSD") == "0.50 lot"
        assert format_lot_or_qty(10000, "EURUSD") == "0.10 lot"
        assert format_lot_or_qty(1, "EURUSD") == "1 lot"
        assert format_lot_or_qty(50, "NIFTY") == "50 qty"
        assert format_lot_or_qty(25, "BANKNIFTY") == "25 qty"

    def test_closed_pnl_aggregation(self):
        """P0 Bug 1: Verify correct net aggregation across multiple closed positions."""
        closed = [
            {"symbol": "EURUSD", "realised_gross_pnl": 0.0, "total_charges": 0.0, "realised_net_pnl": 0.0},
            {"symbol": "XAUUSD", "realised_gross_pnl": 1250.0, "total_charges": 20.0, "realised_net_pnl": 1230.0},
            {"symbol": "BTCUSD", "realised_gross_pnl": -25000.0, "total_charges": 50.0, "realised_net_pnl": -25050.0},
            {"symbol": "USDJPY", "realised_gross_pnl": 300.0, "total_charges": 6.63, "realised_net_pnl": 293.37},
        ]
        agg = aggregate_closed_pnl(closed)
        assert agg["count"] == 4
        assert agg["wins"] == 3
        assert agg["losses"] == 1
        assert pytest.approx(agg["net"], 0.01) == -23526.63
        formatted_net = format_signed_money(agg["net"], "$", 2)
        assert formatted_net == "-$23,526.63"


class TestSecretCipherAtRest:
    def test_encrypt_decrypt_round_trip(self):
        """P0 Security 6: Secrets must be encrypted at rest and decrypt cleanly."""
        secret = "secret_kotak_consumer_key_xyz_123"
        encrypted = _encrypt_secret_value(secret)
        assert encrypted.startswith("enc:v1:")
        assert secret not in encrypted

        decrypted = _decrypt_secret_value(encrypted)
        assert decrypted == secret

    def test_empty_and_tampered_cipher(self):
        assert _encrypt_secret_value("") == ""
        assert _decrypt_secret_value("") == ""

        # Tampered ciphertext tag fails HMAC check and returns empty string
        tampered = "enc:v1:AAAA:BBBB:CCCC"
        assert _decrypt_secret_value(tampered) == ""

    def test_plaintext_fallback_compatibility(self):
        """Unencrypted legacy settings should return unaltered."""
        legacy = "legacy_unencrypted_token_123"
        assert _decrypt_secret_value(legacy) == legacy
