import React, { useContext, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { StoreContext } from "../context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const FloatingTransferButton = ({ to = "/transfer" }) => {
  const { token, coins, refreshCoins } = useContext(StoreContext) || {};
  const navigate = useNavigate();
  const location = useLocation();

  const activeToken = token || (typeof window !== "undefined" ? localStorage.getItem("token") : "");
  const numericCoins = Number(coins ?? 0);
  const balanceMMK = numericCoins * RATE_MMK_PER_COIN;

  useEffect(() => {
    if (!activeToken || typeof refreshCoins !== "function") return;
    refreshCoins(activeToken);

    const pollId = setInterval(() => {
      refreshCoins(activeToken);
    }, 5000);

    return () => clearInterval(pollId);
  }, [activeToken, refreshCoins]);

  // Hide on login/auth pages if not logged in, or on the transfer page itself
  if (!activeToken || location.pathname === to) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      title={`Transfer Coins (MMK ${balanceMMK.toLocaleString()} • ${numericCoins.toLocaleString()} Coins)`}
      aria-label="Coin Transfer"
      style={{
        position: "fixed",
        left: "20px",
        bottom: "20px",
        zIndex: 999,
        display: "inline-flex",
        alignItems: "center",
        gap: "10px",
        padding: "12px 16px",
        borderRadius: "999px",
        border: "1px solid rgba(52, 211, 153, 0.55)",
        background: "linear-gradient(135deg, #0f172a 0%, #030712 100%)",
        color: "#f3f4f6",
        boxShadow: "0 10px 28px rgba(0, 0, 0, 0.55), 0 0 18px rgba(52, 211, 153, 0.22)",
        fontFamily: '"Outfit", system-ui, -apple-system, sans-serif',
        cursor: "pointer",
        transition: "transform 0.15s ease, border-color 0.15s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-2px)";
        e.currentTarget.style.borderColor = "#34d399";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
        e.currentTarget.style.borderColor = "rgba(52, 211, 153, 0.55)";
      }}
    >
      <span
        style={{
          width: "32px",
          height: "32px",
          borderRadius: "50%",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #34d399, #10b981)",
          color: "#030712",
          fontFamily: '"JetBrains Mono", monospace',
          fontWeight: 900,
          fontSize: "15px",
        }}
      >
        ⇄
      </span>
      <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.15 }}>
        <span style={{ fontWeight: 800, fontSize: "13.5px", color: "#34d399" }}>
          Transfer Coins
        </span>
        <span
          style={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: "11px",
            color: "#fbbf24",
          }}
        >
          MMK {balanceMMK.toLocaleString()} • {numericCoins.toLocaleString()}
        </span>
      </span>
    </button>
  );
};

export default FloatingTransferButton;