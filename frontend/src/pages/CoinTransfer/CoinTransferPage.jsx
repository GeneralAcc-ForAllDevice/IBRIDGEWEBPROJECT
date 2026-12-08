import React, { useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { StoreContext } from "../../context/StoreContext";
import "./CoinTransferPage.css";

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
    <div className="ct-page">
      <div className="ct-container">
        {/* Top Wallet Banner */}
        <div className="ct-wallet-banner">
          <div>
            <h2>User-to-User Coin Transfer</h2>
            <p>
              1 Coin = 1 MMK — အခြား User တစ်ဦးထံသို့ Coin ချက်ချင်း လွှဲပြောင်းနိုင်ပါသည်။
            </p>
          </div>

          <div className="ct-wallet-actions">
            <div className="ct-balance-pill">
              MMK {currentBalanceMMK.toLocaleString()} • {numericCoins.toLocaleString()} Coins
            </div>
            <button
              type="button"
              className="ct-buy-btn"
              onClick={() => navigate("/buy-coins")}
            >
              + Buy Coins (KPay)
            </button>
          </div>
        </div>

        {/* Transfer Form */}
        <form onSubmit={handleTransfer} className="ct-form-card">
          <h3>လွှဲပြောင်းမည့် အချက်အလက်များ</h3>

          {recipients.length > 0 && (
            <div className="ct-field">
              <label>Registered User ထဲမှ ရွေးချယ်ရန် (Optional)</label>
              <select
                value={selectedRecipientId}
                onChange={handleSelectRecipient}
                className="ct-input"
              >
                <option value="">
                  -- User ရွေးချယ်ပါ သို့မဟုတ် အောက်တွင် Email / ID ထည့်ပါ --
                </option>
                {recipients.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.name || "User"} ({r.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="ct-field">
            <label>လက်ခံမည့် User ၏ Email သို့မဟုတ် User ID</label>
            <input
              type="text"
              placeholder="ဥပမာ - user@example.com သို့မဟုတ် 65f..."
              value={recipientIdentifier}
              onChange={(e) => {
                setRecipientIdentifier(e.target.value);
                setSelectedRecipientId("");
              }}
              required
              className="ct-input"
            />
          </div>

          <div className="ct-field">
            <label>Coin ပမာဏ (1 Coin = 1 MMK)</label>
            <div className="ct-quick-row">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmount(String(amt))}
                  className={`ct-quick-btn ${transferCoins === amt ? "active" : ""}`}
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
              className="ct-input"
            />
          </div>

          <div className="ct-field">
            <input
              type="text"
              placeholder="မှတ်ချက် (Optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="ct-input"
            />
          </div>

          <button
            type="submit"
            disabled={sending || transferCoins < 1 || transferCoins > numericCoins}
            className="ct-submit-btn"
          >
            {sending
              ? "လွှဲနေပါသည်..."
              : `⇄ Transfer MMK ${transferMMK.toLocaleString()} (${transferCoins.toLocaleString()} Coins)`}
          </button>
        </form>

        {/* Recent Coin History */}
        <div className="ct-history-card">
          <h3>Recent Coin Activity ({coinLogs.length})</h3>
          {coinLogs.length === 0 ? (
            <p className="ct-empty-text">Coin မှတ်တမ်း မရှိသေးပါ။</p>
          ) : (
            <div className="ct-logs-list">
              {coinLogs.slice(0, 15).map((log, i) => {
                const delta = Number(log.amount || 0);
                const isPositive = delta >= 0;
                return (
                  <div key={log._id || i} className="ct-log-row">
                    <span>{log.reason || "Coin Transaction"}</span>
                    <strong className={isPositive ? "positive" : "negative"}>
                      {isPositive ? "+" : ""}
                      {delta.toLocaleString()} Coins (MMK{" "}
                      {Math.abs(delta * RATE_MMK_PER_COIN).toLocaleString()})
                    </strong>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CoinTransferPage;