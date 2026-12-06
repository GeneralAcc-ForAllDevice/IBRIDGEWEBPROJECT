import React, { useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const CoinToWalletCashout = () => {
  const { url, token, coins, refreshCoins } = useContext(StoreContext) || {};

  const [paymentMethod, setPaymentMethod] = useState("kpay");
  const [coinsAmount, setCoinsAmount] = useState("500");
  const [receiverPhone, setReceiverPhone] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [myCashouts, setMyCashouts] = useState([]);

  const activeToken =
    token || (typeof window !== "undefined" ? localStorage.getItem("token") : "");

  const buildEndpoint = useCallback(
    (path) => {
      const cleaned = String(url || "").trim().replace(/\/+$/, "");
      return cleaned ? `${cleaned}${path}` : path;
    },
    [url]
  );

  const activeHeaders = useCallback(() => {
    const t =
      activeToken ||
      (typeof window !== "undefined" ? localStorage.getItem("token") : "");
    return t ? { token: t, Authorization: `Bearer ${t}` } : {};
  }, [activeToken]);

  const fetchMyCashouts = useCallback(async () => {
    if (!activeToken) return;
    try {
      const res = await axios.get(
        buildEndpoint("/api/coin-cashout/my-requests"),
        { headers: activeHeaders(), timeout: 8000 }
      );
      if (res.data?.success && Array.isArray(res.data.data)) {
        setMyCashouts(res.data.data);
      }
    } catch {
      // Ignore transient errors
    }
  }, [activeToken, buildEndpoint, activeHeaders]);

  useEffect(() => {
    if (!activeToken) return;
    fetchMyCashouts();
    const id = setInterval(fetchMyCashouts, 5000);
    return () => clearInterval(id);
  }, [activeToken, fetchMyCashouts]);

  const parsedCoins = Math.max(0, Math.floor(Number(coinsAmount) || 0));
  const payoutMMK = parsedCoins * RATE_MMK_PER_COIN;
  const availableCoins = Number(coins ?? 0);
  const label = paymentMethod === "wave" ? "Wave" : "KPay";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeToken) {
      toast.error("ကျေးဇူးပြု၍ Login အရင်ဝင်ပါ");
      return;
    }
    if (parsedCoins < 100) {
      toast.warning("အနည်းဆုံး 100 Coins (MMK 100) ထုတ်ယူနိုင်ပါသည်");
      return;
    }
    if (parsedCoins > availableCoins) {
      toast.error("Coin လက်ကျန် မလုံလောက်ပါ");
      return;
    }
    if (!receiverPhone.trim()) {
      toast.warning(`ငွေလက်ခံမည့် ${label} ဖုန်းနံပါတ် ထည့်ပါ`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await axios.post(
        buildEndpoint("/api/coin-cashout/request"),
        {
          paymentMethod,
          coinsAmount: parsedCoins,
          receiverPhone: receiverPhone.trim(),
          receiverName: receiverName.trim(),
          note: note.trim(),
        },
        { headers: activeHeaders(), timeout: 8000 }
      );

      if (res.data?.success) {
        toast.success(
          res.data.message || `${label} Cash-Out Request တင်ပြီးပါပြီ`
        );
        setReceiverPhone("");
        setReceiverName("");
        setNote("");
        if (typeof refreshCoins === "function") {
          await refreshCoins(activeToken);
        }
        await fetchMyCashouts();
      } else {
        toast.error(res.data?.message || "Cash-Out Request တင်၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          "Cash-Out Request တင်ရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        padding: "20px",
        borderRadius: "16px",
        background: "rgba(15, 23, 42, 0.92)",
        border: "1px solid rgba(56, 189, 248, 0.35)",
        color: "#f3f4f6",
        fontFamily: '"Outfit", system-ui, -apple-system, sans-serif',
        marginTop: "20px",
      }}
    >
      <h3 style={{ marginTop: 0, color: "#38bdf8" }}>
        Coin → KPay / Wave Transfer (Cash Out)
      </h3>
      <p style={{ margin: "4px 0 14px", fontSize: "13px", color: "#9ca3af" }}>
        1 Coin = 1 MMK — သင့် Coin များကို KPay သို့မဟုတ် Wave သို့
        ငွေထုတ်ယူရန် Request တင်နိုင်ပါသည်။
      </p>

      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      >
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setPaymentMethod("kpay")}
            style={{
              flex: 1,
              minWidth: "130px",
              padding: "10px 12px",
              borderRadius: "10px",
              border:
                paymentMethod === "kpay"
                  ? "2px solid #38bdf8"
                  : "1px solid rgba(255,255,255,0.16)",
              background:
                paymentMethod === "kpay"
                  ? "rgba(56, 189, 248, 0.18)"
                  : "rgba(3, 7, 18, 0.65)",
              color: "#38bdf8",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Transfer to KPay
          </button>
          <button
            type="button"
            onClick={() => setPaymentMethod("wave")}
            style={{
              flex: 1,
              minWidth: "130px",
              padding: "10px 12px",
              borderRadius: "10px",
              border:
                paymentMethod === "wave"
                  ? "2px solid #fbbf24"
                  : "1px solid rgba(255,255,255,0.16)",
              background:
                paymentMethod === "wave"
                  ? "rgba(251, 191, 36, 0.18)"
                  : "rgba(3, 7, 18, 0.65)",
              color: "#fbbf24",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Transfer to Wave
          </button>
        </div>

        <input
          type="number"
          min="100"
          step="1"
          placeholder="ထုတ်ယူမည့် Coin ပမာဏ (ဥပမာ - 500)"
          value={coinsAmount}
          onChange={(e) => setCoinsAmount(e.target.value)}
          required
          style={{
            padding: "10px 12px",
            borderRadius: "10px",
            border: "1px solid rgba(255,255,255,0.18)",
            background: "#030712",
            color: "#fef3c7",
            fontFamily: '"JetBrains Mono", monospace',
          }}
        />

        <input
          type="tel"
          placeholder={`လက်ခံမည့် ${label} ဖုန်းနံပါတ် (09xxxxxxxxx)`}
          value={receiverPhone}
          onChange={(e) => setReceiverPhone(e.target.value)}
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
          placeholder={`${label} Account အမည် (Optional)`}
          value={receiverName}
          onChange={(e) => setReceiverName(e.target.value)}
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

        <div
          style={{
            padding: "10px 12px",
            borderRadius: "10px",
            background: "rgba(52, 211, 153, 0.1)",
            border: "1px solid rgba(52, 211, 153, 0.3)",
            display: "flex",
            justifyContent: "space-between",
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: "13px",
          }}
        >
          <span>Receive via {label}:</span>
          <strong style={{ color: "#34d399" }}>
            MMK {payoutMMK.toLocaleString()} ({parsedCoins.toLocaleString()}{" "}
            Coins)
          </strong>
        </div>

        <button
          type="submit"
          disabled={submitting || parsedCoins < 100 || parsedCoins > availableCoins}
          style={{
            padding: "12px",
            borderRadius: "10px",
            border: "none",
            background: "linear-gradient(135deg, #38bdf8, #0ea5e9)",
            color: "#030712",
            fontFamily: '"JetBrains Mono", monospace',
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          {submitting
            ? "ပို့နေပါသည်..."
            : `💸 Request ${label} Transfer (MMK ${payoutMMK.toLocaleString()})`}
        </button>
      </form>

      {myCashouts.length > 0 && (
        <div
          style={{
            marginTop: "18px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <strong style={{ fontSize: "13.5px", color: "#d1d5db" }}>
            My Coin → KPay/Wave Requests ({myCashouts.length})
          </strong>
          {myCashouts.map((item) => (
            <div
              key={item._id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "8px",
                padding: "10px 12px",
                borderRadius: "10px",
                background: "rgba(3, 7, 18, 0.72)",
                fontSize: "13px",
              }}
            >
              <div>
                <strong style={{ fontFamily: '"JetBrains Mono", monospace' }}>
                  [{String(item.paymentMethod || "kpay").toUpperCase()}] MMK{" "}
                  {Number(item.amountMMK || 0).toLocaleString()} (
                  {Number(item.coinsAmount || 0).toLocaleString()} Coins)
                </strong>
                <div style={{ fontSize: "12px", color: "#9ca3af" }}>
                  To: {item.receiverPhone}
                  {item.receiverName ? ` (${item.receiverName})` : ""}
                </div>
              </div>
              <span
                style={{
                  padding: "3px 9px",
                  borderRadius: "999px",
                  fontSize: "11.5px",
                  fontWeight: 700,
                  background:
                    item.status === "approved"
                      ? "rgba(52, 211, 153, 0.18)"
                      : item.status === "rejected"
                      ? "rgba(248, 113, 113, 0.18)"
                      : "rgba(251, 191, 36, 0.18)",
                  color:
                    item.status === "approved"
                      ? "#34d399"
                      : item.status === "rejected"
                      ? "#f87171"
                      : "#fbbf24",
                }}
              >
                {String(item.status || "pending").toUpperCase()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CoinToWalletCashout;