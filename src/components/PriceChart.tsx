"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { OhlcvCandle } from "@/lib/types";
import { formatUsd } from "@/lib/format";

export function PriceChart({ candles }: { candles: OhlcvCandle[] }) {
  if (!candles.length || candles.length < 3) {
    return (
      <div className="chart-empty">
        Pool too new for a chart — need a few more CoinGecko OHLCV candles
        before a path shows up.
      </div>
    );
  }

  const data = candles.map((c) => ({
    ...c,
    close: Math.max(0, c.close),
    label: new Date(c.time * 1000).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }),
  }));

  const first = data[0]?.close ?? 0;
  const last = data[data.length - 1]?.close ?? 0;
  const up = last >= first;
  const stroke = up ? "#2DD4BF" : "#FBBF24";
  const fill = up ? "url(#upFill)" : "url(#downFill)";
  const maxClose = Math.max(...data.map((d) => d.close), 0);
  const yMax = maxClose > 0 ? maxClose * 1.08 : 0.000001;

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="upFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#14B8A6" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="downFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E2A03A" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#E2A03A" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(232,238,247,0.08)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "#8B9BB0", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            domain={[0, yMax]}
            allowDataOverflow
            tick={{ fill: "#8B9BB0", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={64}
            tickFormatter={(v) => formatUsd(Math.max(0, Number(v)))}
          />
          <Tooltip
            contentStyle={{
              background: "#070B12",
              border: "1px solid rgba(232,238,247,0.12)",
              borderRadius: 10,
              color: "#F8FAFC",
              fontSize: 12,
            }}
            formatter={(value) => [
              formatUsd(Math.max(0, Number(value ?? 0))),
              "Close",
            ]}
          />
          <Area
            type="monotone"
            dataKey="close"
            stroke={stroke}
            strokeWidth={2.2}
            fill={fill}
            isAnimationActive
            animationDuration={700}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
