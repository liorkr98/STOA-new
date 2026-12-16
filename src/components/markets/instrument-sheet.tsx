"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { DayChange } from "@/components/markets/day-change";
import { FollowTicker } from "@/components/markets/follow-control";
import { price as fmtPrice } from "@/lib/format";
import type { Candle } from "@/lib/market/candle-types";
import { CartTap } from "@/components/interest-cart/cart-tap";

function SheetSpark({ candles }: { candles: Candle[] }) {
  const closes = candles.map((c) => c.close).filter((n) => Number.isFinite(n));
  if (closes.length < 2) {
    return <p className="markets-pending mt-6 block">No range for this yet.</p>;
  }
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;
  const w = 320;
  const h = 140;
  const line = closes
    .map((p, i) => {
      const x = (i / (closes.length - 1)) * w;
      const y = 8 + (1 - (p - min) / span) * (h - 16);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join("");
  const rising = closes[closes.length - 1] >= closes[0];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-6 h-36 w-full" role="img" aria-label="Price over six months">
      <path
        d={line}
        fill="none"
        stroke={rising ? "var(--gain)" : "var(--loss)"}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface SheetPayload {
  symbol: string;
  name: string;
  isEtf: boolean;
  price: number | null;
  changePercent: number | null;
  candles: Candle[];
}

const SheetContext = createContext<{ open: (symbol: string) => void } | null>(null);

/** Any surface can open an instrument without navigating away from itself. */
export function useInstrumentSheet() {
  return useContext(SheetContext);
}

export function InstrumentSheetProvider({ children }: { children: ReactNode }) {
  const [symbol, setSymbol] = useState<string | null>(null);
  const open = useCallback((s: string) => setSymbol(s.toUpperCase()), []);
  const value = useMemo(() => ({ open }), [open]);

  return (
    <SheetContext.Provider value={value}>
      {children}
      {symbol && <InstrumentSheet symbol={symbol} onClose={() => setSymbol(null)} />}
    </SheetContext.Provider>
  );
}

function InstrumentSheet({ symbol, onClose }: { symbol: string; onClose: () => void }) {
  // Tagged with the symbol it describes, so switching instruments shows the
  // loading state during render instead of being reset from the effect.
  const [result, setResult] = useState<{ symbol: string; payload: SheetPayload | null } | null>(
    null,
  );
  const settled = result?.symbol === symbol ? result : null;
  const data = settled?.payload ?? null;
  const failed = settled !== null && settled.payload === null;

  useEffect(() => {
    let live = true;
    fetch(`/api/markets/sheet?symbol=${encodeURIComponent(symbol)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("failed"))))
      .then((payload: SheetPayload) => live && setResult({ symbol, payload }))
      .catch(() => live && setResult({ symbol, payload: null }));
    return () => {
      live = false;
    };
  }, [symbol]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="sheet-root" role="dialog" aria-modal="true" aria-label={`${symbol} overview`}>
      <button type="button" className="sheet-scrim" onClick={onClose} aria-label="Close" />

      <aside className="sheet-panel scroll-area">
        <div className="sheet-head">
          <div className="min-w-0">
            <h2 className="sheet-name">{data?.name ?? symbol}</h2>
            <p className="sheet-sub">
              {symbol}
              {data?.isEtf ? (
                <>
                  <span aria-hidden> · </span>ETF
                </>
              ) : null}
            </p>
            <CartTap ticker={symbol} className="mt-2" />
          </div>
          <button type="button" onClick={onClose} className="sheet-close focus-ring" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="sheet-price-row">
          <span className="sheet-price">
            {data?.price == null ? (
              <span className="markets-pending">No price</span>
            ) : (
              fmtPrice(data.price)
            )}
          </span>
          {/* DAY-CHANGE-PENDING: real when the single-symbol snapshot has it,
              reserved at the same width when it does not. */}
          <DayChange percent={data?.changePercent ?? null} />
          <FollowTicker ticker={symbol} className="ml-auto" />
        </div>

        {failed ? (
          <p className="markets-empty">Could not load {symbol} right now.</p>
        ) : !data ? (
          <p className="markets-pending mt-6 block">Loading {symbol}…</p>
        ) : (
          <SheetSpark candles={data.candles} />
        )}

        <Link href={`/markets/${symbol}`} className="sheet-full focus-ring" onClick={onClose}>
          Open full page
          <ArrowRight size={14} />
        </Link>
      </aside>
    </div>
  );
}

/**
 * A ticker chip that opens the sheet instead of navigating. Falls back to a
 * plain link when no provider is mounted, so it is safe anywhere.
 */
export function SheetTickerChip({ ticker }: { ticker: string }) {
  const sheet = useInstrumentSheet();
  const chip =
    "inline-flex items-center rounded-chip border border-border bg-surface-2 px-2 py-0.5 num text-ticker font-semibold text-text transition-colors hover:border-border-strong focus-ring";

  if (!sheet) {
    return (
      <Link href={`/markets/${ticker}`} className={chip}>
        {ticker}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={chip}
      title={`${ticker} overview`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        sheet.open(ticker);
      }}
    >
      {ticker}
    </button>
  );
}
