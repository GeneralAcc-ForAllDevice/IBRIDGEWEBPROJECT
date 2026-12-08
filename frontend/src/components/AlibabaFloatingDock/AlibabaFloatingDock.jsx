import React, { useContext, useState, useEffect, useCallback } from "react";
import "./AlibabaFloatingDock.css";
import { useNavigate, useLocation } from "react-router-dom";
import { StoreContext } from "../../context/StoreContext";
import axios from "axios";

const RATE_MMK_PER_COIN = 1;

const AlibabaFloatingDock = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { url, token, coins, refreshCoins } = useContext(StoreContext) || {};

  const [unreadCount, setUnreadCount] = useState(0);
  const [showGoTop, setShowGoTop] = useState(false);

  const activeToken =
    token ||
    (typeof window !== "undefined" ? localStorage.getItem("token") : "");
  const cleanUrl = String(url || "").trim().replace(/\/+$/, "");
  const numericCoins = Number(coins ?? 0);
  const balanceMMK = numericCoins * RATE_MMK_PER_COIN;

  const calculateLocalUnread = useCallback(() => {
    try {
      const readCounts = JSON.parse(
        localStorage.getItem("chat_read_counts") || "{}"
      );
      const activity = JSON.parse(
        localStorage.getItem("chat_last_activity") || "{}"
      );
      return Object.keys(activity).reduce((sum, userId) => {
        const last = Number(activity[userId] || 0);
        const read = Number(readCounts[userId] || 0);
        return sum + (last > read ? 1 : 0);
      }, 0);
    } catch {
      return 0;
    }
  }, []);

  const syncChatUnread = useCallback(async () => {
    if (!activeToken) {
      setUnreadCount(0);
      return;
    }

    const localUnread = calculateLocalUnread();
    setUnreadCount(localUnread);

    if (!cleanUrl) return;
    try {
      const res = await axios.get(`${cleanUrl}/api/chat/unread-count`, {
        headers: { token: activeToken },
      });
      if (res.data?.success) {
        const apiUnread = Number(res.data.unreadCount ?? res.data.count ?? 0);
        setUnreadCount(Math.max(localUnread, apiUnread));
      }
    } catch {
      // Fallback to local storage unread count
    }
  }, [activeToken, cleanUrl, calculateLocalUnread]);

  useEffect(() => {
    syncChatUnread();
    if (!activeToken) return;
    const interval = setInterval(syncChatUnread, 5000);
    return () => clearInterval(interval);
  }, [activeToken, syncChatUnread]);

  useEffect(() => {
    if (!activeToken || typeof refreshCoins !== "function") return;
    refreshCoins(activeToken);
    const interval = setInterval(() => {
      refreshCoins(activeToken);
    }, 8000);
    return () => clearInterval(interval);
  }, [activeToken, refreshCoins]);

  useEffect(() => {
    const handleScroll = () => {
      setShowGoTop(window.scrollY > 180);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (location.pathname.startsWith("/chat")) {
    return null;
  }

  const handleMessageClick = () => {
    if (!activeToken) {
      window.dispatchEvent(new CustomEvent("ibridge:open-login"));
      return;
    }
    navigate("/chat/friends");
  };

  const handleTransferClick = () => {
    if (!activeToken) {
      window.dispatchEvent(new CustomEvent("ibridge:open-login"));
      return;
    }
    navigate("/transfer");
  };

  const handleGoToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <aside className="ali-dock-root" aria-label="Alibaba quick action dock">
      <div className="ali-dock-panel">
        <button
          type="button"
          onClick={handleMessageClick}
          className="ali-dock-btn ali-dock-msg-btn"
          title="Message"
          aria-label="Message"
        >
          <span className="ali-dock-icon-wrap">
            <span className="ali-dock-icon" aria-hidden="true">
              ✉
            </span>
            {unreadCount > 0 && (
              <span className="ali-dock-badge">{unreadCount}</span>
            )}
          </span>
          <span className="ali-dock-label">Message</span>
        </button>

        <div className="ali-dock-divider" />

        <button
          type="button"
          onClick={handleTransferClick}
          className="ali-dock-btn ali-dock-transfer-btn"
          title="Transfer"
          aria-label="Transfer"
        >
          <span className="ali-dock-icon-wrap">
            <span className="ali-dock-icon" aria-hidden="true">
              ⇄
            </span>
          </span>
          <span className="ali-dock-label">Transfer</span>
          {activeToken && (
            <span className="ali-dock-meta">
              {balanceMMK.toLocaleString()}c
            </span>
          )}
        </button>

        <div className="ali-dock-divider" />

        <button
          type="button"
          onClick={handleGoToTop}
          className={`ali-dock-btn ali-dock-top-btn ${
            showGoTop ? "is-active" : "is-idle"
          }`}
          title="Go to Top"
          aria-label="Go to Top"
        >
          <span className="ali-dock-icon-wrap">
            <span className="ali-dock-icon" aria-hidden="true">
              ↑
            </span>
          </span>
          <span className="ali-dock-label">Go to Top</span>
        </button>
      </div>
    </aside>
  );
};

export default AlibabaFloatingDock;