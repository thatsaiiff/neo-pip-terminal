/**
 * Pure Formatting & P&L Aggregation Helpers for Neo PIP Terminal
 * Works in both Browser (window.NeoFmt) and Node.js (module.exports) for unit testing.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NeoFmt = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FOREX_LOT_UNITS = {
    XAUUSD: { qty_per_lot: 100, decimals: 2, kind: 'COMMODITY' },
    XAGUSD: { qty_per_lot: 5000, decimals: 3, kind: 'COMMODITY' },
    BTCUSD: { qty_per_lot: 100, decimals: 2, kind: 'CRYPTO' },
    ETHUSD: { qty_per_lot: 100, decimals: 2, kind: 'CRYPTO' },
    USOIL:  { qty_per_lot: 1000, decimals: 2, kind: 'COMMODITY' },
    USTEC:  { qty_per_lot: 1, decimals: 2, kind: 'INDEX' },
    EURUSD: { qty_per_lot: 100000, decimals: 5, kind: 'FX' },
    GBPUSD: { qty_per_lot: 100000, decimals: 5, kind: 'FX' },
    USDJPY: { qty_per_lot: 100000, decimals: 3, kind: 'FX' },
    AUDUSD: { qty_per_lot: 100000, decimals: 5, kind: 'FX' },
  };

  function normSym(sym) {
    return String(sym || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function isFxPair(sym) {
    const s = normSym(sym);
    return ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP', 'EURJPY', 'GBPJPY'].includes(s);
  }

  function isUsdQuotedAsset(sym) {
    const s = normSym(sym);
    return ['XAUUSD', 'XAGUSD', 'BTCUSD', 'ETHUSD', 'USOIL', 'USTEC', 'BTC', 'ETH'].includes(s);
  }

  /**
   * Returns the display currency symbol for an asset's price quote:
   * - Standard FX pairs (EURUSD, GBPUSD, AUDUSD): '' (no symbol)
   * - JPY FX pairs (USDJPY, EURJPY, GBPJPY): '¥'
   * - USD-quoted commodities/crypto/indices (XAUUSD, BTCUSD, etc.): '$'
   * - Indian equities/F&O: '₹'
   */
  function priceCurrencySym(sym = '', marketMode = 'indian') {
    const s = normSym(sym);
    if (!s) return marketMode === 'forex' ? '$' : '₹';
    if (s.endsWith('JPY') && s.length === 6) return '¥';
    if (isFxPair(s)) return '';
    if (isUsdQuotedAsset(s)) return '$';
    return marketMode === 'forex' ? '$' : '₹';
  }

  function accountCurrencySym(marketMode = 'indian') {
    return marketMode === 'forex' ? '$' : '₹';
  }

  function getLocaleForSym(currencySym) {
    return currencySym === '₹' ? 'en-IN' : 'en-US';
  }

  /**
   * Formats money with sign BEFORE currency symbol (e.g. -$23,526.63, +$1,234.50)
   * and thousands separators.
   */
  function formatMoney(val, currencySym = '$', decimals = 2) {
    const n = Number(val || 0);
    if (!Number.isFinite(n)) return `${currencySym}0.00`;
    const sign = n < 0 ? '-' : '';
    const locale = getLocaleForSym(currencySym);
    const formatted = Math.abs(n).toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${sign}${currencySym}${formatted}`;
  }

  function formatSignedMoney(val, currencySym = '$', decimals = 2) {
    const n = Number(val || 0);
    if (!Number.isFinite(n)) return `+${currencySym}0.00`;
    const sign = n < 0 ? '-' : '+';
    const locale = getLocaleForSym(currencySym);
    const formatted = Math.abs(n).toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${sign}${currencySym}${formatted}`;
  }

  /**
   * Formats an asset quote price with proper currency symbol & thousands separators.
   */
  function formatAssetPrice(val, sym = '', decimals = null, marketMode = 'indian') {
    const n = Number(val);
    if (!Number.isFinite(n)) return '—';
    const s = normSym(sym);
    const spec = FOREX_LOT_UNITS[s];
    const decs = decimals !== null && decimals !== undefined ? decimals : (spec ? spec.decimals : 2);
    const c = priceCurrencySym(sym, marketMode);
    const locale = getLocaleForSym(c);
    const sign = n < 0 ? '-' : '';
    return `${sign}${c}${Math.abs(n).toLocaleString(locale, {
      minimumFractionDigits: decs,
      maximumFractionDigits: decs,
    })}`;
  }

  /**
   * Formats quantity as lots for Forex/CFD pairs (e.g. 100000 -> "1 lot", 10000 -> "0.1 lot")
   * and formatted units for Indian equities/F&O.
   */
  function formatLotOrQty(qty, sym = '', explicitLots = null) {
    const q = Number(qty || 0);
    const s = normSym(sym);
    const spec = FOREX_LOT_UNITS[s];
    if (explicitLots !== null && explicitLots !== undefined && Number(explicitLots) > 0 && spec) {
      const l = Number(explicitLots);
      const lStr = Number.isInteger(l) ? String(l) : l.toFixed(2).replace(/\.?0+$/, '');
      return `${lStr} ${l === 1 ? 'lot' : 'lots'}`;
    }
    if (spec && spec.qty_per_lot > 0 && q > 0) {
      const lots = q / spec.qty_per_lot;
      if (lots >= 0.01) {
        const lStr = Number.isInteger(lots) ? String(lots) : lots.toFixed(2).replace(/\.?0+$/, '');
        return `${lStr} ${Number(lStr) === 1 ? 'lot' : 'lots'}`;
      }
    }
    return `${q.toLocaleString('en-IN')} qty`;
  }

  /**
   * Aggregates closed position lifecycles consistently for summary & header cards.
   */
  function aggregateClosedPnl(closedPositions) {
    const list = Array.isArray(closedPositions) ? closedPositions : [];
    let totalGross = 0;
    let totalCharges = 0;
    let totalNet = 0;
    let wins = 0;
    let losses = 0;

    for (const cp of list) {
      const gross = Number(cp.realised_gross_pnl !== undefined ? cp.realised_gross_pnl : (cp.gross_realised_pnl !== undefined ? cp.gross_realised_pnl : (cp.realized_pnl || 0)));
      const charges = Number(cp.total_charges || 0);
      const net = Number(cp.realised_net_pnl !== undefined ? cp.realised_net_pnl : (cp.net_realised_pnl !== undefined ? cp.net_realised_pnl : (gross - charges)));

      if (Number.isFinite(gross)) totalGross += gross;
      if (Number.isFinite(charges)) totalCharges += charges;
      if (Number.isFinite(net)) {
        totalNet += net;
        if (net > 0) wins += 1;
        else if (net < 0) losses += 1;
      }
    }

    return {
      totalGross: Number(totalGross.toFixed(2)),
      totalCharges: Number(totalCharges.toFixed(2)),
      totalNet: Number(totalNet.toFixed(2)),
      wins,
      losses,
      count: list.length,
    };
  }

  function formatPnlWithIndicator(val, currencySym = '$', decimals = 2) {
    const n = Number(val || 0);
    const arrow = n > 0 ? '▲' : (n < 0 ? '▼' : '•');
    return `${arrow} ${formatSignedMoney(n, currencySym, decimals)}`;
  }

  function checkQuoteStaleness(quoteTimeSec, isFallback = false, nowSec = null, thresholdSec = 15) {
    const now = nowSec !== null ? nowSec : Math.floor(Date.now() / 1000);
    const ts = Number(quoteTimeSec || 0);
    const ageSec = ts > 0 ? Math.max(0, Math.round(now - ts)) : 999;
    const stale = Boolean(isFallback) || ts <= 0 || ageSec > thresholdSec;
    let formattedTime = '—';
    if (ts > 0) {
      try {
        formattedTime = new Date(ts * 1000).toLocaleTimeString('en-GB', { hour12: false });
      } catch (_) {}
    }
    return { stale, isFallback: Boolean(isFallback), ageSec, formattedTime };
  }

  return {
    priceCurrencySym,
    accountCurrencySym,
    formatMoney,
    formatSignedMoney,
    formatAssetPrice,
    formatLotOrQty,
    aggregateClosedPnl,
    formatPnlWithIndicator,
    checkQuoteStaleness,
  };
}));
