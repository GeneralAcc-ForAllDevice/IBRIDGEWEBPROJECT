import React, { useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { StoreContext } from "../context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const PaySellerWithCoins = ({
  items = [],
  totalAmountMMK = 0,
  address = {},
  sellerId = "",
  onSuccess,
}) => {
  const { url, token, coins, refreshCoins, setCartItems } =
    useContext(StoreContext) || {};
  const navigate = useNavigate();
  const [paying, setPaying] = useState(false);

  const activeToken =
    token || (typeof window !== "undefined" ? localStorage.getItem("token") : "");
  const numericCoins = Number(coins ?? 0);
  const balanceMMK = numericCoins * RATE_MMK_PER_COIN;

  const requiredCoins = Math.max(0, Math.ceil(Number(totalAmountMMK || 0)));
  const requiredMMK = requiredCoins * RATE_MMK_PER_COIN;
  const hasItems = Array.isArray(items) && items.length > 0;
  const hasEnoughCoins = hasItems && requiredCoins > 0 && numericCoins >= requiredCoins;

  const buildEndpoint = useCallback(
    (path) => {
      const cleaned = String(url || "").trim().replace(/\/+$/, "");
      return cleaned ? `${cleaned}${path}` : path;
    },
    [url]
  );

  useEffect(() => {
    if (!activeToken || typeof refreshCoins !== "function") return;
    refreshCoins(activeToken);

    const pollId = setInterval(() => {
      refreshCoins(activeToken);
    }, 5000);

    return () => clearInterval(pollId);
  }, [activeToken, refreshCoins]);

  const handlePaySellerWithCoins = async () => {
    if (!activeToken) {
      toast.error("ကျေးဇူးပြု၍ Login အရင်ဝင်ပါ");
      window.dispatchEvent(new CustomEvent("ibridge:open-login"));
      return;
    }

    if (!hasItems || requiredCoins < 1) {
      toast.warning("Cart ထဲတွင် ဝယ်ယူမည့် Product မရှိပါ");
      return;
    }

    if (!hasEnoughCoins) {
      toast.error(
        `Coin မလုံလောက်ပါ။ လိုအပ်ချက်: MMK ${requiredMMK.toLocaleString()} (${requiredCoins.toLocaleString()} Coins)`
      );
      return;
    }

    setPaying(true);
    try {
      const res = await axios.post(
        buildEndpoint("/api/coins/purchase-from-seller"),
        {
          items,
          amount: requiredCoins,
          address,
          ...(sellerId ? { sellerId } : {}),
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
            `Seller သို့ MMK ${requiredMMK.toLocaleString()} (${requiredCoins.toLocaleString()} Coins) ပေးချေပြီးပါပြီ`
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
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        padding: "14px",
        borderRadius: "12px",
        background: "rgba(15, 23, 42, 0.92)",
        border: "1px solid rgba(251, 191, 36, 0.35)",
        fontFamily: '"Outfit", system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px",
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: "12.5px",
        }}
      >
        <span style={{ color: "#9ca3af" }}>Your Coin Wallet:</span>
        <strong style={{ color: "#fbbf24" }}>
          MMK {balanceMMK.toLocaleString()} • {numericCoins.toLocaleString()} Coins
        </strong>
      </div>

      <button
        type="button"
        disabled={paying || !hasEnoughCoins}
        onClick={handlePaySellerWithCoins}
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
          ? "Seller သို့ Coin ပေးချေနေပါသည်..."
          : `🪙 Pay Seller with Coins (MMK ${requiredMMK.toLocaleString()} • ${requiredCoins.toLocaleString()} Coins)`}
      </button>

      {hasItems && !hasEnoughCoins && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
            fontSize: "12.5px",
            color: "#f87171",
          }}
        >
          <span>
            Coin မလုံလောက်ပါ ({(requiredCoins - numericCoins).toLocaleString()} Coins ထပ်လိုပါသည်)
          </span>
          <button
            type="button"
            onClick={() => navigate("/buy-coins")}
            style={{
              padding: "6px 10px",
              borderRadius: "8px",
              border: "1px solid rgba(251, 191, 36, 0.45)",
              background: "rgba(251, 191, 36, 0.14)",
              color: "#fbbf24",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            + Buy Coins (KPay)
          </button>
        </div>
      )}
    </div>
  );
};

export default PaySellerWithCoins;