"use client";

import { useEffect, useRef, useState } from "react";
import type { LongTailToken } from "@/lib/types";
import {
  PROMPT_CHIPS,
  buildRegularChat,
  buildSuperChat,
  findTokenFromQuery,
  minaChatReply,
  resolvePromptChip,
  seedChatFeed,
  type StreamChatMessage,
} from "@/lib/streamChat";

export function LiveChat({
  tokens,
  featuredMint,
  concentration,
  holderPctByMint,
  onFeatureToken,
  onChatFocus,
}: {
  tokens: LongTailToken[];
  featuredMint?: string | null;
  concentration?: number | null;
  holderPctByMint?: Record<string, number>;
  onFeatureToken: (token: LongTailToken, viewerName?: string | null) => void;
  onChatFocus?: (active: boolean) => void;
}) {
  const [messages, setMessages] = useState<StreamChatMessage[]>(() =>
    seedChatFeed(tokens),
  );
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef(0);
  const idRef = useRef(0);

  function nextId(prefix: string) {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }

  useEffect(() => {
    if (!tokens.length) return;
    const id = window.setInterval(() => {
      const ranked = [...tokens].sort((a, b) => b.momentumScore - a.momentumScore);
      const idx = cursorRef.current % ranked.length;
      cursorRef.current += 1;
      const token = ranked[idx];
      if (!token) return;
      const next =
        cursorRef.current % 3 === 0
          ? buildSuperChat(token) || buildRegularChat(token, cursorRef.current)
          : buildRegularChat(token, cursorRef.current);
      setMessages((prev) => [...prev.slice(-40), { ...next, id: nextId(next.id) }]);
    }, 4200);
    return () => window.clearInterval(id);
  }, [tokens]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const viewerCount = (1280 + tokens.length * 37).toLocaleString("en-US");

  function pulseChatFocus() {
    onChatFocus?.(true);
    window.setTimeout(() => onChatFocus?.(false), 2600);
  }

  function featureFromMessage(message: StreamChatMessage) {
    if (!message.tokenMint) return;
    const token = tokens.find((t) => t.mint === message.tokenMint);
    if (!token) return;
    pulseChatFocus();
    onFeatureToken(token, message.user);
    const top10 =
      (token.mint === featuredMint ? concentration : null) ??
      holderPctByMint?.[token.mint] ??
      null;
    const reply = minaChatReply(token, top10, message.user);
    setMessages((prev) => [
      ...prev,
      { ...reply, id: nextId("mina-thanks"), createdAt: Date.now() },
    ]);
  }

  function askMina(raw: string) {
    const text = raw.trim();
    if (!text) return;
    const stamp = idRef.current + 1;
    const viewerMsg: StreamChatMessage = {
      id: nextId("viewer"),
      kind: "chat",
      tone: "viewer",
      user: "You",
      text,
      createdAt: stamp,
    };
    setMessages((prev) => [...prev, viewerMsg]);
    setInput("");

    const token = findTokenFromQuery(text, tokens);
    if (!token) {
      setMessages((prev) => [
        ...prev,
        {
          id: nextId("mina-miss"),
          kind: "chat",
          tone: "mina",
          user: "Mina",
          text: "Hmm, I can't match that to a live long-tail pool on the CoinGecko wire yet. Try a symbol, name, or mint from the queue, tail gang!",
          createdAt: stamp + 1,
        },
      ]);
      return;
    }

    pulseChatFocus();
    onFeatureToken(token, "You");
    const top10 =
      (token.mint === featuredMint ? concentration : null) ??
      holderPctByMint?.[token.mint] ??
      null;
    const reply = minaChatReply(token, top10, "You");
    setMessages((prev) => [
      ...prev,
      { ...reply, id: nextId("mina"), createdAt: stamp + 1 },
    ]);
  }

  function runChip(kind: (typeof PROMPT_CHIPS)[number]["kind"]) {
    const token = resolvePromptChip(kind, tokens);
    const label = PROMPT_CHIPS.find((c) => c.kind === kind)?.label || kind;
    const stamp = idRef.current + 1;
    const viewerMsg: StreamChatMessage = {
      id: nextId("viewer-chip"),
      kind: "chat",
      tone: "viewer",
      user: "You",
      text: label,
      createdAt: stamp,
    };
    setMessages((prev) => [...prev, viewerMsg]);
    if (!token) {
      setMessages((prev) => [
        ...prev,
        {
          id: nextId("mina-empty"),
          kind: "chat",
          tone: "mina",
          user: "Mina",
          text: "Wire is still warming up — give CoinGecko a second, tail gang!",
          createdAt: stamp + 1,
        },
      ]);
      return;
    }
    pulseChatFocus();
    onFeatureToken(token, "You");
    const top10 =
      (kind === "holders" || token.mint === featuredMint
        ? concentration
        : null) ??
      holderPctByMint?.[token.mint] ??
      null;
    const reply = minaChatReply(token, top10, "You");
    setMessages((prev) => [
      ...prev,
      { ...reply, id: nextId("mina"), createdAt: stamp + 1 },
    ]);
  }

  return (
    <aside className="live-chat" aria-label="Live stream chat">
      <header className="chat-header">
        <div>
          <strong>Live chat</strong>
          <span>YouTube Live style · real CoinGecko events</span>
        </div>
        <span className="chat-viewers">{viewerCount} watching</span>
      </header>

      <div className="chat-list" ref={listRef}>
        {messages.map((message) => (
          <button
            key={message.id}
            type="button"
            className={`chat-row ${message.kind} tone-${message.tone} ${
              message.tokenMint === featuredMint ? "featured" : ""
            }`}
            onClick={() => featureFromMessage(message)}
            disabled={!message.tokenMint}
          >
            {message.kind === "superchat" ? (
              <div className="superchat-card">
                <div className="superchat-top">
                  <span>{message.user}</span>
                  <em>{message.amountLabel}</em>
                </div>
                <p>{message.text}</p>
              </div>
            ) : (
              <p>
                <span className={`chat-user tone-${message.tone}`}>
                  {message.user}
                </span>{" "}
                {message.text}
              </p>
            )}
          </button>
        ))}
      </div>

      <div className="chat-prompts">
        {PROMPT_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            className="prompt-chip"
            onClick={() => runChip(chip.kind)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <form
        className="chat-composer"
        onSubmit={(event) => {
          event.preventDefault();
          askMina(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Mina: symbol, name, or mint…"
          aria-label="Ask Mina in chat"
        />
        <button type="submit">Send</button>
      </form>
    </aside>
  );
}
