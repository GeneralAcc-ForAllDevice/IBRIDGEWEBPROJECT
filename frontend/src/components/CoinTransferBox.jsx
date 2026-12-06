import React, { useState, useContext, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const CoinTransferBox = ({ onTransferSuccess }) => {
  const { url, token, coins, refreshCoins } = useContext(StoreContext) || {};
  const [recipientIdentifier, setRecipientIdentifier] = useState("");
  const [amount, setAmount] = useState("50");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const numericCoins = Number(coins ?? 0);
  const transferCoins = Math.max(0, Math.floor(Number(amount) || 0));
  const transferMMK = transferCoins * RATE_MMK_PER_COIN;

  const buildEndpoint = useCallback(
    (path) => {
      const cleaned = String(url || "").trim().replace(/\/+$/, "");
      return cleaned ? `${cleaned}${path}` : path;
    },
    [url]
  );

  const handleTransfer = async (e) => {
    e.preventDefault();
    const activeToken = token || localStorage.getItem("token");
    if (!activeToken) {
      toast.error("ကျေးဇူးပြု၍ Login အရင်ဝင်ပါ");
      return;
    }
    if (!recipientIdentifier.trim()) {
      toast.warning("လွှဲပေးမည့် User ၏ Email သို့မဟုတ် User ID ထည့်ပါ");
      return;
    }
    if (transferCoins < 1) {
      toast.warning("အနည်းဆုံး 1 Coin (MMK 1) လွှဲပြောင်းရပါမည်");
      return;
    }
    if (transferCoins > numericCoins) {
      toast.error("လက်ကျန် Coin မလုံလောက်ပါ");
      return;
    }

    setSending(true);
    try {
      const res = await axios.post(
        buildEndpoint("/api/coins/transfer"),
        {
          recipientIdentifier: recipientIdentifier.trim(),
          amount: transferCoins,
          note: note.trim(),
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
            `MMK ${transferMMK.toLocaleString()} (${transferCoins.toLocaleString()} Coins) လွှဲပြီးပါပြီ`
        );
        setRecipientIdentifier("");
        setAmount("50");
        setNote("");
        if (typeof refreshCoins === "function") {
          await refreshCoins(activeToken);
        }
        if (typeof onTransferSuccess === "function") {
          onTransferSuccess(res.data.data);
        }
      } else {
        toast.error(res.data?.message || "Coin လွှဲ၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Coin လွှဲပြောင်းရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      onSubmit={handleTransfer}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        padding: "20px",
        borderRadius: "16px",
        background: "rgba(15, 23, 42, 0.92)",
        border: "1px solid rgba(52, 211, 153, 0.35)",
        color: "#f3f4f6",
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
        }}
      >
        <h3 style={{ margin: 0, color: "#34d399" }}>
          ⇄ User-to-User Coin Transfer (1 Coin = 1 MMK)
        </h3>
        <span
          style={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: "13px",
            color: "#fbbf24",
          }}
        >
          Balance: MMK {(numericCoins * RATE_MMK_PER_COIN).toLocaleString()} (
          {numericCoins.toLocaleString()} Coins)
        </span>
      </div>

      <input
        type="text"
        placeholder="လက်ခံမည့် User Email သို့မဟုတ် User ID"
        value={recipientIdentifier}
        onChange={(e) => setRecipientIdentifier(e.target.value)}
        required
        style={{
          padding: "10px 12px",
          borderRadius: "10px",
          border: "1px solid rgba(255,255,255,0.18)",
          background: "#030712",
          color: "#fef3c7",
        }}
      />

      <input
        type="number"
        min="1"
        max={numericCoins > 0 ? numericCoins : undefined}
        step="1"
        placeholder="လွှဲမည့် Coin ပမာဏ (1 Coin = 1 MMK)"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        required
        style={{
          padding: "10px 12px",
          borderRadius: "10px",
          border: "1px solid rgba(255,255,255,0.18)",
          background: "#030712",
          color: "#fef3c7",
        }}
      />

      <input
        type="text"
        placeholder="မှတ်ချက် (Optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        style={{
          padding: "10px 12px",
          borderRadius: "10px",
          border: "1px solid rgba(255,255,255,0.18)",
          background: "#030712",
          color: "#fef3c7",
        }}
      />

      <button
        type="submit"
        disabled={sending || transferCoins < 1 || transferCoins > numericCoins}
        style={{
          padding: "12px",
          borderRadius: "10px",
          border: "none",
          background: "linear-gradient(135deg, #34d399, #10b981)",
          color: "#030712",
          fontFamily: '"JetBrains Mono", monospace',
          fontWeight: 800,
          cursor: "pointer",
        }}
      >
        {sending
          ? "လွှဲနေပါသည်..."
          : `⇄ Send MMK ${transferMMK.toLocaleString()} (${transferCoins.toLocaleString()} Coins)`}
      </button>
    </form>
  );
};

export default CoinTransferBox;