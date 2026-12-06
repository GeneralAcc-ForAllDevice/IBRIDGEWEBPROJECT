import React, { useState, useContext, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { StoreContext } from "../context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const PayWithCoinsButton = ({ items, totalAmountMMK, address, onSuccess }) => {
  const { url, token, coins, refreshCoins, setCartItems } =
    useContext(StoreContext) || {};
  const navigate = useNavigate();
  const [paying, setPaying] = useState(false);

  const numericCoins = Number(coins ?? 0);
  const requiredCoins = Math.max(0, Math.ceil(Number(totalAmountMMK || 0)));
  const hasEnoughCoins = numericCoins >= requiredCoins && requiredCoins > 0;

  const buildEndpoint = useCallback(
    (path) => {
      const cleaned = String(url || "").trim().replace(/\/+$/, "");
      return cleaned ? `${cleaned}${path}` : path;
    },
    [url]
  );

  const handlePayWithCoins = async () => {
    const activeToken = token || localStorage.getItem("token");
    if (!activeToken) {
      toast.error("ကျေးဇူးပြု၍ Login အရင်ဝင်ပါ");
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      toast.warning("Cart ထဲတွင် Product မရှိပါ");
      return;
    }
    if (!hasEnoughCoins) {
      toast.error(
        `Coin မလုံလောက်ပါ။ လိုအပ်ချက်: MMK ${requiredCoins.toLocaleString()} (${requiredCoins.toLocaleString()} Coins)`
      );
      return;
    }

    setPaying(true);
    try {
      const res = await axios.post(
        buildEndpoint("/api/coins/buy-order"),
        {
          items,
          amount: requiredCoins,
          address,
        },
        {
          headers: {
            token: activeToken,
            Authorization: `Bearer ${activeToken}`,
          },
          timeout: 8000,
        }
      );

      if (res.data?.success) {
        toast.success(
          res.data.message ||
            `Coin ဖြင့် ဝယ်ယူမှု အောင်မြင်ပါသည် (MMK ${requiredCoins.toLocaleString()} • ${requiredCoins.toLocaleString()} Coins)`
        );
        if (typeof setCartItems === "function") {
          setCartItems({});
        }
        if (typeof refreshCoins === "function") {
          await refreshCoins(activeToken);
        }
        if (typeof onSuccess === "function") {
          onSuccess(res.data.data);
        }
        navigate("/myorders");
      } else {
        toast.error(res.data?.message || "Coin ဖြင့် ဝယ်ယူ၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Order တင်ရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setPaying(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <button
        type="button"
        disabled={paying || !hasEnoughCoins}
        onClick={handlePayWithCoins}
        style={{
          padding: "12px 16px",
          borderRadius: "10px",
          border: "1px solid #fbbf24",
          background: hasEnoughCoins
            ? "linear-gradient(135deg, #fbbf24, #f59e0b)"
            : "rgba(255,255,255,0.08)",
          color: hasEnoughCoins ? "#030712" : "#9ca3af",
          fontFamily: '"JetBrains Mono", monospace',
          fontWeight: 800,
          cursor: hasEnoughCoins ? "pointer" : "not-allowed",
        }}
      >
        {paying
          ? "Order တင်နေပါသည်..."
          : `🪙 Pay with Coins (MMK ${requiredCoins.toLocaleString()} • ${requiredCoins.toLocaleString()} Coins)`}
      </button>

      {!hasEnoughCoins && requiredCoins > 0 && (
        <span style={{ fontSize: "12.5px", color: "#f87171" }}>
          လက်ကျန် Balance: MMK {(numericCoins * RATE_MMK_PER_COIN).toLocaleString()} (
          {numericCoins.toLocaleString()} Coins) — Coin ထပ်ဖြည့်ရန် လိုအပ်ပါသည်။
        </span>
      )}
    </div>
  );
};

export default PayWithCoinsButton;