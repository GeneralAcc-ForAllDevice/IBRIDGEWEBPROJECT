import React, { useContext, useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { StoreContext } from "../../context/StoreContext";
import "./FloatingMessageButton.css";

const FloatingMessageButton = () => {
  const { token, url } = useContext(StoreContext) || {};
  const [unreadCount, setUnreadCount] = useState(0);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const checkUnread = useCallback(async () => {
    const activeToken = token || localStorage.getItem("token");
    const activeUrl = String(url ?? "").replace(/\/+$/, "");

    if (!activeToken || !activeUrl) {
      setUnreadCount(0);
      return;
    }

    try {
      const headers = {
        token: activeToken,
        Authorization: `Bearer ${activeToken}`,
      };

      const res = await axios.get(`${activeUrl}/api/chat/users`, {
        headers,
        timeout: 8000,
      });

      if (res.data?.success) {
        const friends = Array.isArray(res.data.myFriends) ? res.data.myFriends : [];
        let savedReads = {};
        try {
          savedReads = JSON.parse(localStorage.getItem("chat_read_counts") || "{}");
        } catch {
          savedReads = {};
        }

        let totalNew = 0;

        await Promise.all(
          friends.slice(0, 10).map(async (fId) => {
            try {
              const msgRes = await axios.post(
                `${activeUrl}/api/chat/messages`,
                { otherUserId: fId },
                { headers, timeout: 8000 }
              );
              if (msgRes.data?.success) {
                const incoming = (msgRes.data.data || []).filter(
                  (m) => String(m.senderId) === String(fId)
                ).length;
                const diff = incoming - Number(savedReads[fId] || 0);
                if (diff > 0) totalNew += diff;
              }
            } catch {
              // Ignore per-thread fetch failure
            }
          })
        );

        setUnreadCount(totalNew);
      }
    } catch {
      // Ignore polling error
    }
  }, [token, url]);

  useEffect(() => {
    checkUnread();
    const interval = setInterval(checkUnread, 15000);
    return () => clearInterval(interval);
  }, [checkUnread, pathname]);

  const activeToken = token || localStorage.getItem("token");
  if (!activeToken) return null;

  const handleOpenMessages = () => {
    setUnreadCount(0);
    navigate("/chat");
  };

  return (
    <button
      type="button"
      className="got-floating-msg-btn"
      onClick={handleOpenMessages}
      aria-label="Open Messages"
      title="Messages"
    >
      <span className="got-floating-msg-icon">✉</span>
      <span className="got-floating-msg-label">Messages</span>
      {unreadCount > 0 && (
        <span className="got-floating-msg-badge">{unreadCount}</span>
      )}
    </button>
  );
};

export default FloatingMessageButton;