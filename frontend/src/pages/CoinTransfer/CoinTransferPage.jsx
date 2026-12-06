import React, { useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { StoreContext } from "../../context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK
const QUICK_AMOUNTS = [10, 50, 100, 500];

const CoinTransferPage = () => {
  const { url, token, user, coins, refreshCoins } = useContext(StoreContext) || {};
  const navigate = useNavigate();

  const [recipients, setRecipients] = useState([]);
  const [selectedRecipientId, setSelectedRecipientId] = useState("");
  const [recipientIdentifier, setRecipientIdentifier] = useState("");
  const [amount, setAmount] = useState("50");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [coinLogs, setCoinLogs] = useState([]);

  const numericCoins = Number(coins ?? 0);
  const currentBalanceMMK = numericCoins * RATE_MMK_PER_COIN;
  const transferCoins = Math.max(0, Math.floor(Number(amount) || 0));
  const transferMMK = transferCoins * RATE_MMK_PER_COIN;

  const buildEndpoint = useCallback(
    (path) => {
      const cleaned = String(url || "").trim().replace(/\/+$/, "");
      return cleaned ? `${cleaned}${path}` : path;
    },
    [url]
  );

  const activeHeaders = useCallback(() => {
    const t = token || localStorage.getItem("token") || "";
    return t ? { token: t, Authorization: `Bearer ${t}` } : {};
  }, [token]);

  const fetchRecipientsAndLogs = useCallback(async () => {
    const activeToken = token || localStorage.getItem("token");
    if (!activeToken) return;

    const headers = activeHeaders();
    const myId = String(user?._id || user?.id || "");

    try {
      const [usersRes, profileRes] = await Promise.all([
        axios
          .get(buildEndpoint("/api/chat/users"), { headers, timeout: 8000 })
          .catch(() => null),
        axios
          .get(buildEndpoint("/api/user/profile"), { headers, timeout: 8000 })
          .catch(() => null),
      ]);

      const rawUsers =
        usersRes?.data?.allUsers ||
        usersRes?.data?.users ||
        usersRes?.data?.data ||
        [];

      if (Array.isArray(rawUsers)) {
        const filtered = rawUsers.filter((u) => String(u?._id || "") !== myId);
        setRecipients(filtered);
      }

      const profileUser =
        profileRes?.data?.user || profileRes?.data?.data || profileRes?.data;
      if (Array.isArray(profileUser?.coinLogs)) {
        setCoinLogs([...profileUser.coinLogs].reverse());
      }
    } catch {
      // Ignore transient polling errors
    }
  }, [token, user, activeHeaders, buildEndpoint]);

  useEffect(() => {
    const activeToken = token || localStorage.getItem("token");
    if (!activeToken) {
      toast.error("ကျေးဇူးပြု၍ Login အရင်ဝင်ပါ");
      navigate("/");
      return;
    }

    fetchRecipientsAndLogs();
    if (typeof refreshCoins === "function") {
      refreshCoins(activeToken);
    }

    const pollId = setInterval(() => {
      fetchRecipientsAndLogs();
      if (typeof refreshCoins === "function") {
        refreshCoins(activeToken);
      }
    }, 5000);

    return () => clearInterval(pollId);
  }, [token, navigate, fetchRecipientsAndLogs, refreshCoins]);

  const handleSelectRecipient = (e) => {
    const val = e.target.value;
    setSelectedRecipientId(val);
    if (val) {
      setRecipientIdentifier(val);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    const activeToken = token || localStorage.getItem("token");
    if (!activeToken) {
      toast.error("ကျေးဇူးပြု၍ Login အရင်ဝင်ပါ");
      return;
    }

    const target = String(recipientIdentifier || selectedRecipientId || "").trim();
    if (!target) {
      toast.warning("လွှဲပေးမည့် User ကို ရွေးပါ သို့မဟုတ် Email / User ID ထည့်ပါ");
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
          recipientIdentifier: target,
          amount: transferCoins,
          note: note.trim(),
        },
        {
          headers: activeHeaders(),
          timeout: 8000,
        }
      );

      if (res.data?.success) {
        toast.success(
          res.data.message ||
            `MMK ${transferMMK.toLocaleString()} (${transferCoins.toLocaleString()} Coins) လွှဲပြီးပါပြီ`
        );
        setRecipientIdentifier("");
        setSelectedRecipientId("");
        setAmount("50");
        setNote("");

        if (typeof refreshCoins === "function") {
          await refreshCoins(activeToken);
        }
        await fetchRecipientsAndLogs();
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
    <div
      style={{
        maxWidth: "860px",
        margin: "28px auto",
        padding: "0 16px 60px",
        color: "#f3f4f6",
        fontFamily: '"Outfit", system-ui, -apple-system, sans-serif',
        backgroundColor: "#030712",
      }}
    >
      {/* Top Wallet Banner */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          padding: "20px",
          borderRadius: "16px",
          background:
            "linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(3, 7, 18, 0.98))",
          border: "1px solid rgba(52, 211, 153, 0.35)",
          marginBottom: "20px",
        }}
      >
        <div>
          <h2 style={{ margin: 0, color: "#34d399" }}>
            User-to-User Coin Transfer
          </h2>
          <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "#9ca3af" }}>
            1 Coin = 1 MMK — အခြား User တစ်ဦးထံသို့ Coin ချက်ချင်း လွှဲပြောင်းနိုင်ပါသည်။
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "10px",
              background: "rgba(251, 191, 36, 0.14)",
              border: "1px solid rgba(251, 191, 36, 0.4)",
              fontFamily: '"JetBrains Mono", monospace',
              fontWeight: 800,
              color: "#fef3c7",
            }}
          >
            MMK {currentBalanceMMK.toLocaleString()} • {numericCoins.toLocaleString()} Coins
          </div>
          <button
            type="button"
            onClick={() => navigate("/buy-coins")}
            style={{
              padding: "10px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(251, 191, 36, 0.45)",
              background: "rgba(251, 191, 36, 0.12)",
              color: "#fbbf24",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            + Buy Coins (KPay)
          </button>
        </div>
      </div>

      {/* Transfer Form */}
      <form
        onSubmit={handleTransfer}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "14px",
          padding: "20px",
          borderRadius: "16px",
          background: "rgba(15, 23, 42, 0.92)",
          border: "1px solid rgba(255,255,255,0.12)",
          marginBottom: "24px",
        }}
      >
        <h3 style={{ margin: 0 }}>လွှဲပြောင်းမည့် အချက်အလက်များ</h3>

        {recipients.length > 0 && (
          <div>
            <label style={{ display: "block", fontSize: "13px", color: "#9ca3af", marginBottom: "6px" }}>
              Registered User ထဲမှ ရွေးချယ်ရန် (Optional)
            </label>
            <select
              value={selectedRecipientId}
              onChange={handleSelectRecipient}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "10px",
                border: "1px solid rgba(255,255,255,0.18)",
                background: "#030712",
                color: "#fef3c7",
              }}
            >
              <option value="">-- User ရွေးချယ်ပါ သို့မဟုတ် အောက်တွင် Email / ID ထည့်ပါ --</option>
              {recipients.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.name || "User"} ({r.email})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label style={{ display: "block", fontSize: "13px", color: "#9ca3af", marginBottom: "6px" }}>
            လက်ခံမည့် User ၏ Email သို့မဟုတ် User ID
          </label>
          <input
            type="text"
            placeholder="ဥပမာ - user@example.com သို့မဟုတ် 65f..."
            value={recipientIdentifier}
            onChange={(e) => {
              setRecipientIdentifier(e.target.value);
              setSelectedRecipientId("");
            }}
            required
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.18)",
              background: "#030712",
              color: "#fef3c7",
              boxSizing: "border-box",
            }}
          />
        </div>

        <div>
          <label style={{ display: "block", fontSize: "13px", color: "#9ca3af", marginBottom: "6px" }}>
            Coin ပမာဏ (1 Coin = 1 MMK)
          </label>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setAmount(String(amt))}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border:
                    transferCoins === amt
                      ? "1px solid #34d399"
                      : "1px solid rgba(255,255,255,0.15)",
                  background:
                    transferCoins === amt
                      ? "rgba(52, 211, 153, 0.18)"
                      : "rgba(3, 7, 18, 0.7)",
                  color: transferCoins === amt ? "#34d399" : "#e5e7eb",
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: "12.5px",
                  cursor: "pointer",
                }}
              >
                {amt} Coins (MMK {amt})
              </button>
            ))}
          </div>

          <input
            type="number"
            min="1"
            max={numericCoins > 0 ? numericCoins : undefined}
            step="1"
            placeholder="Coin ပမာဏ ထည့်ပါ"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.18)",
              background: "#030712",
              color: "#fef3c7",
              boxSizing: "border-box",
            }}
          />
        </div>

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
            : `⇄ Transfer MMK ${transferMMK.toLocaleString()} (${transferCoins.toLocaleString()} Coins)`}
        </button>
      </form>

      {/* Recent Coin History */}
      <div
        style={{
          padding: "20px",
          borderRadius: "16px",
          background: "rgba(15, 23, 42, 0.92)",
          border: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        <h3 style={{ marginTop: 0 }}>Recent Coin Activity ({coinLogs.length})</h3>
        {coinLogs.length === 0 ? (
          <p style={{ color: "#9ca3af", margin: 0 }}>Coin မှတ်တမ်း မရှိသေးပါ။</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {coinLogs.slice(0, 15).map((log, i) => {
              const delta = Number(log.amount || 0);
              const isPositive = delta >= 0;
              return (
                <div
                  key={log._id || i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "8px",
                    padding: "10px 12px",
                    borderRadius: "10px",
                    background: "rgba(3, 7, 18, 0.72)",
                  }}
                >
                  <span style={{ fontSize: "13.5px" }}>{log.reason || "Coin Transaction"}</span>
                  <strong
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      color: isPositive ? "#34d399" : "#f87171",
                    }}
                  >
                    {isPositive ? "+" : ""}
                    {delta.toLocaleString()} Coins (MMK {Math.abs(delta * RATE_MMK_PER_COIN).toLocaleString()})
                  </strong>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CoinTransferPage;