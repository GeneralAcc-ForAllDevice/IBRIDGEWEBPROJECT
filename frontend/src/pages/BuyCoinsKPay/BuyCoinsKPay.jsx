import React, { useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../../context/StoreContext";
import { useNavigate } from "react-router-dom";
import CoinToWalletCashout from "../../components/CoinToWalletCashout";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK
const MAX_SCREENSHOT_BYTES = 20 * 1024 * 1024; // 20 MB

const COIN_PACKAGES = [
  { coins: 100, label: "Starter" },
  { coins: 500, label: "Popular" },
  { coins: 1000, label: "Pro" },
  { coins: 5000, label: "Bulk" },
].map((pkg) => ({
  ...pkg,
  mmk: pkg.coins * RATE_MMK_PER_COIN,
}));

const PAYMENT_CHANNELS = {
  kpay: {
    id: "kpay",
    label: "KBZPay (KPay)",
    shortLabel: "KPay",
    accountName: "IBRIDGE Computer Sale & Service",
    phone: "09-757779228",
    phonePlaceholder: "လွှဲလိုက်သော KPay ဖုန်းနံပါတ် (ဥပမာ - 09xxxxxxxxx)",
    txPlaceholder: "KPay Transaction ID / နောက်ဆုံး ဂဏန်းများ",
    screenshotLabel: "KPay Screenshot (Optional)",
    accent: "#38bdf8",
    bg: "rgba(56, 189, 248, 0.16)",
  },
  wave: {
    id: "wave",
    label: "WavePay (Wave)",
    shortLabel: "Wave",
    accountName: "IBRIDGE Computer Sale & Service",
    phone: "09-757779228", // Replace with your dedicated Wave number if different
    phonePlaceholder: "လွှဲလိုက်သော Wave ဖုန်းနံပါတ် (ဥပမာ - 09xxxxxxxxx)",
    txPlaceholder: "Wave Transaction ID / နောက်ဆုံး ဂဏန်းများ",
    screenshotLabel: "Wave Screenshot (Optional)",
    accent: "#fbbf24",
    bg: "rgba(251, 191, 36, 0.16)",
  },
};

const extractTopupList = (payload) => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.requests)) return payload.requests;
  if (payload.data && Array.isArray(payload.data.data)) return payload.data.data;
  if (payload.data && Array.isArray(payload.data.requests)) {
    return payload.data.requests;
  }
  return [];
};

const BuyCoinsKPay = () => {
  const { url, token, user, coins, refreshCoins } = useContext(StoreContext) || {};
  const navigate = useNavigate();

  const [paymentMethod, setPaymentMethod] = useState("kpay");
  const [selectedCoins, setSelectedCoins] = useState(100);
  const [customCoins, setCustomCoins] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [senderPhone, setSenderPhone] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [note, setNote] = useState("");
  const [screenshot, setScreenshot] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [requestError, setRequestError] = useState("");
  const [myRequests, setMyRequests] = useState([]);

  const activeChannel = PAYMENT_CHANNELS[paymentMethod] || PAYMENT_CHANNELS.kpay;

  const activeCoins = useCustom
    ? Math.max(0, Math.floor(Number(customCoins) || 0))
    : selectedCoins;
  const totalMMK = activeCoins * RATE_MMK_PER_COIN;
  const numericCoins = Number(coins ?? 0);
  const currentBalanceMMK = numericCoins * RATE_MMK_PER_COIN;

  const referenceCode = `IBR-${activeChannel.shortLabel.toUpperCase()}-${String(
    user?._id || "USER"
  )
    .slice(-5)
    .toUpperCase()}-${activeCoins}`;

  const activeToken =
    token || (typeof window !== "undefined" ? localStorage.getItem("token") : "");

  const activeHeaders = useCallback(() => {
    const t =
      activeToken ||
      (typeof window !== "undefined" ? localStorage.getItem("token") : "");
    return t ? { token: t, Authorization: `Bearer ${t}` } : {};
  }, [activeToken]);

  const buildEndpoint = useCallback(
    (path) => {
      const cleanedUrl = String(url || "").trim().replace(/\/+$/, "");
      if (cleanedUrl) return `${cleanedUrl}${path}`;
      return path;
    },
    [url]
  );

  useEffect(() => {
    if (!screenshot) {
      setPreviewUrl("");
      return undefined;
    }
    const objectUrl = URL.createObjectURL(screenshot);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [screenshot]);

  const fetchMyRequests = useCallback(
    async (showSpinner = false) => {
      const currentToken =
        activeToken ||
        (typeof window !== "undefined" ? localStorage.getItem("token") : "");
      if (!currentToken) {
        setLoadingRequests(false);
        return;
      }

      const endpoint = buildEndpoint("/api/coin-topup/my-requests");
      if (showSpinner) setLoadingRequests(true);

      try {
        const res = await axios.get(endpoint, {
          headers: activeHeaders(),
          timeout: 8000,
        });

        const list = extractTopupList(res.data);
        if (res.data?.success !== false) {
          setMyRequests(list);
          setRequestError("");
        } else {
          setRequestError(res.data?.message || "Request စာရင်း ဖတ်၍မရပါ");
        }
      } catch (err) {
        const msg =
          err?.response?.data?.message ||
          `${err?.message || "Network Error"} (${endpoint})`;
        setRequestError(msg);
      } finally {
        setLoadingRequests(false);
      }
    },
    [activeToken, buildEndpoint, activeHeaders]
  );

  useEffect(() => {
    const currentToken =
      activeToken ||
      (typeof window !== "undefined" ? localStorage.getItem("token") : "");
    if (!currentToken) {
      toast.error("ကျေးဇူးပြု၍ Login အရင်ဝင်ပါ");
      navigate("/");
      return;
    }

    fetchMyRequests(true);
    if (typeof refreshCoins === "function") {
      refreshCoins(currentToken);
    }

    const pollId = setInterval(() => {
      fetchMyRequests(false);
      if (typeof refreshCoins === "function") {
        refreshCoins(currentToken);
      }
    }, 5000);

    return () => clearInterval(pollId);
  }, [activeToken, navigate, fetchMyRequests, refreshCoins]);

  const handleScreenshotChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setScreenshot(null);
      return;
    }
    if (!file.type || !file.type.startsWith("image/")) {
      toast.warning("Image file သာ ရွေးချယ်ပါ");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_SCREENSHOT_BYTES) {
      toast.warning("Screenshot ဆိုဒ် 20MB ထက် မကျော်ရပါ");
      e.target.value = "";
      return;
    }
    setScreenshot(file);
  };

  const handleCopy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} ကူးယူပြီးပါပြီ`);
    } catch {
      toast.info(`${label}: ${text}`);
    }
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!Number.isInteger(activeCoins) || activeCoins < 10) {
      toast.warning("အနည်းဆုံး MMK 10 (10 Coins) မှ စတင်ဝယ်ယူနိုင်ပါသည်");
      return;
    }
    if (!senderPhone.trim() || !transactionRef.trim()) {
      toast.warning(
        `${activeChannel.shortLabel} ဖုန်းနံပါတ်နှင့် Transaction Reference နံပါတ် ထည့်ပါ`
      );
      return;
    }

    const endpoint = buildEndpoint("/api/coin-topup/request");
    setSubmitting(true);
    setRequestError("");

    try {
      const formData = new FormData();
      formData.append("paymentMethod", activeChannel.id);
      formData.append("provider", activeChannel.id);
      formData.append("coinsAmount", String(activeCoins));
      formData.append("amountMMK", String(totalMMK));
      formData.append("senderPhone", senderPhone.trim());
      formData.append("transactionRef", transactionRef.trim());
      formData.append("referenceCode", referenceCode);
      formData.append("note", note.trim());
      if (screenshot) {
        formData.append("screenshot", screenshot);
      }

      const res = await axios.post(endpoint, formData, {
        headers: activeHeaders(),
        timeout: 15000,
      });

      if (res.data?.success) {
        toast.success(
          res.data.message ||
            `${activeChannel.shortLabel} Top-Up Request ပို့ပြီးပါပြီ။ Admin အတည်ပြုပြီးနောက် Coin ဝင်ပါမည်။`
        );

        const createdItem = res.data.data?.request || res.data.data;
        if (createdItem && typeof createdItem === "object") {
          const normalizedItem = {
            ...createdItem,
            paymentMethod: createdItem.paymentMethod || activeChannel.id,
          };
          setMyRequests((prev) => {
            const exists = prev.some(
              (r) => r._id && normalizedItem._id && r._id === normalizedItem._id
            );
            return exists ? prev : [normalizedItem, ...prev];
          });
        }

        setSenderPhone("");
        setTransactionRef("");
        setNote("");
        setScreenshot(null);
        await fetchMyRequests(false);
      } else {
        const msg = res.data?.message || "Request ပို့၍မရပါ";
        setRequestError(msg);
        toast.error(msg);
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        `${err?.message || "Network Error"} (${endpoint})`;
      setRequestError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: "880px",
        margin: "28px auto",
        padding: "0 16px 60px",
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
          gap: "12px",
          padding: "20px",
          borderRadius: "16px",
          background:
            "linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(3, 7, 18, 0.98))",
          border: "1px solid rgba(251, 191, 36, 0.4)",
          marginBottom: "20px",
        }}
      >
        <div>
          <h2 style={{ margin: 0, color: "#fbbf24" }}>
            Buy Coins via KPay or Wave & Contact Admin
          </h2>
          <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "#9ca3af" }}>
            1 Coin = 1 MMK — KPay သို့မဟုတ် Wave ဖြင့် ငွေလွှဲပြီး Request
            တင်နိုင်ပါသည်။ Status များ အလိုအလျောက် ပေါ်လာပါမည်။
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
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
            MMK {currentBalanceMMK.toLocaleString()} •{" "}
            {numericCoins.toLocaleString()} Coins
          </div>
          <button
            type="button"
            onClick={() => navigate("/profile")}
            style={{
              padding: "10px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.06)",
              color: "#f3f4f6",
              cursor: "pointer",
            }}
          >
            ← Profile
          </button>
        </div>
      </div>

      {/* Step 0: Choose KPay or Wave */}
      <div
        style={{
          padding: "20px",
          borderRadius: "16px",
          background: "#0f172a",
          border: "1px solid rgba(255,255,255,0.12)",
          marginBottom: "20px",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          0. ငွေလွှဲမည့် Wallet ရွေးချယ်ပါ (KPay or Wave)
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "12px",
          }}
        >
          {Object.values(PAYMENT_CHANNELS).map((ch) => {
            const selected = paymentMethod === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setPaymentMethod(ch.id)}
                style={{
                  padding: "14px",
                  borderRadius: "12px",
                  border: selected
                    ? `2px solid ${ch.accent}`
                    : "1px solid rgba(255,255,255,0.14)",
                  background: selected ? ch.bg : "#030712",
                  color: "#f9fafb",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: "15px",
                    fontWeight: 800,
                    color: ch.accent,
                  }}
                >
                  {ch.label}
                </div>
                <div
                  style={{
                    fontSize: "12px",
                    color: "#9ca3af",
                    marginTop: "4px",
                  }}
                >
                  {ch.phone}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 1: Select Coin Amount */}
      <div
        style={{
          padding: "20px",
          borderRadius: "16px",
          background: "#0f172a",
          border: "1px solid rgba(255,255,255,0.12)",
          marginBottom: "20px",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          1. ပမာဏ ရွေးချယ်ပါ (1 Coin = {RATE_MMK_PER_COIN} MMK)
        </h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          {COIN_PACKAGES.map((pkg) => {
            const isSelected = !useCustom && selectedCoins === pkg.coins;
            return (
              <button
                key={pkg.coins}
                type="button"
                onClick={() => {
                  setUseCustom(false);
                  setSelectedCoins(pkg.coins);
                }}
                style={{
                  padding: "14px 12px",
                  borderRadius: "12px",
                  border: isSelected
                    ? "2px solid #fbbf24"
                    : "1px solid rgba(255,255,255,0.14)",
                  background: isSelected
                    ? "rgba(251, 191, 36, 0.16)"
                    : "#030712",
                  color: "#fef3c7",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div
                  style={{ fontSize: "11px", color: "#fbbf24", fontWeight: 700 }}
                >
                  {pkg.label}
                </div>
                <div
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: "18px",
                    fontWeight: 800,
                    marginTop: "4px",
                    color: "#fbbf24",
                  }}
                >
                  MMK {pkg.mmk.toLocaleString()}
                </div>
                <div
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: "12.5px",
                    color: "#34d399",
                    marginTop: "4px",
                  }}
                >
                  {pkg.coins.toLocaleString()} Coins
                </div>
              </button>
            );
          })}
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "13.5px",
          }}
        >
          <input
            type="checkbox"
            checked={useCustom}
            onChange={(e) => setUseCustom(e.target.checked)}
          />
          <span>Custom ပမာဏ ထည့်မည် (1 Coin = 1 MMK)</span>
        </label>

        {useCustom && (
          <input
            type="number"
            min="10"
            step="1"
            placeholder="ဥပမာ - 250 (MMK 250 = 250 Coins)"
            value={customCoins}
            onChange={(e) => setCustomCoins(e.target.value)}
            style={{
              marginTop: "10px",
              width: "100%",
              padding: "10px 12px",
              borderRadius: "10px",
              border: "1px solid rgba(251, 191, 36, 0.4)",
              background: "#030712",
              color: "#fef3c7",
              boxSizing: "border-box",
            }}
          />
        )}

        <div
          style={{
            marginTop: "14px",
            padding: "12px 14px",
            borderRadius: "10px",
            background: "rgba(52, 211, 153, 0.1)",
            border: "1px solid rgba(52, 211, 153, 0.3)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <span>လွှဲရမည့် {activeChannel.shortLabel} ငွေပမာဏ:</span>
          <strong
            style={{
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: "18px",
              color: "#34d399",
            }}
          >
            MMK {totalMMK.toLocaleString()} ({activeCoins.toLocaleString()} Coins)
          </strong>
        </div>
      </div>

      {/* Step 2: Account Details */}
      <div
        style={{
          padding: "20px",
          borderRadius: "16px",
          background: "#0f172a",
          border: "1px solid rgba(255,255,255,0.12)",
          marginBottom: "20px",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          2. {activeChannel.label} ငွေလွှဲရန် အချက်အလက် & Admin ဆက်သွယ်ရန်
        </h3>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "#030712",
            }}
          >
            <div>
              <div style={{ fontSize: "12px", color: "#9ca3af" }}>
                {activeChannel.shortLabel} Account Name
              </div>
              <strong>{activeChannel.accountName}</strong>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy(activeChannel.accountName, "Account Name")
              }
              style={{
                padding: "6px 10px",
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Copy
            </button>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "#030712",
            }}
          >
            <div>
              <div style={{ fontSize: "12px", color: "#9ca3af" }}>
                {activeChannel.shortLabel} Phone Number
              </div>
              <strong style={{ fontFamily: '"JetBrains Mono", monospace' }}>
                {activeChannel.phone}
              </strong>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  activeChannel.phone,
                  `${activeChannel.shortLabel} Phone`
                )
              }
              style={{
                padding: "6px 10px",
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Copy
            </button>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "rgba(251, 191, 36, 0.08)",
              border: "1px dashed rgba(251, 191, 36, 0.45)",
            }}
          >
            <div>
              <div style={{ fontSize: "12px", color: "#fbbf24" }}>
                Transfer Note / Reference Code
              </div>
              <strong style={{ fontFamily: '"JetBrains Mono", monospace' }}>
                {referenceCode}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(referenceCode, "Reference Code")}
              style={{
                padding: "6px 10px",
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Copy
            </button>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
            marginTop: "14px",
          }}
        >
          <button
            type="button"
            onClick={() => navigate("/chat")}
            style={{
              padding: "10px 16px",
              borderRadius: "10px",
              border: "1px solid #34d399",
              background: "rgba(52, 211, 153, 0.16)",
              color: "#34d399",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            💬 Chat / Send Screenshot to Admin
          </button>
          <a
            href={`tel:${activeChannel.phone.replace(/[^+\d]/g, "")}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "10px 16px",
              borderRadius: "10px",
              border: "1px solid rgba(251, 191, 36, 0.45)",
              background: "rgba(251, 191, 36, 0.14)",
              color: "#fbbf24",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            📞 Call Admin ({activeChannel.phone})
          </a>
        </div>
      </div>

      {/* Step 3: Submit Request */}
      <form
        onSubmit={handleSubmitRequest}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          padding: "20px",
          borderRadius: "16px",
          background: "#0f172a",
          border: "1px solid rgba(255,255,255,0.12)",
          marginBottom: "20px",
        }}
      >
        <h3 style={{ margin: 0 }}>
          3. {activeChannel.shortLabel} ငွေလွှဲပြီးကြောင်း Request တင်ရန်
        </h3>

        <input
          type="tel"
          placeholder={activeChannel.phonePlaceholder}
          value={senderPhone}
          onChange={(e) => setSenderPhone(e.target.value)}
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
          placeholder={activeChannel.txPlaceholder}
          value={transactionRef}
          onChange={(e) => setTransactionRef(e.target.value)}
          required
          style={{
            padding: "10px 12px",
            borderRadius: "10px",
            border: "1px solid rgba(255,255,255,0.18)",
            background: "#030712",
            color: "#fef3c7",
          }}
        />

        <label style={{ fontSize: "13.5px" }}>
          {activeChannel.screenshotLabel}:
          <input
            type="file"
            accept="image/*"
            onChange={handleScreenshotChange}
            style={{ display: "block", marginTop: "6px" }}
          />
        </label>

        {previewUrl && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <img
              src={previewUrl}
              alt="Selected slip preview"
              style={{
                width: "64px",
                height: "64px",
                objectFit: "cover",
                borderRadius: "8px",
                border: "1px solid rgba(255,255,255,0.2)",
              }}
            />
            <span style={{ fontSize: "12.5px", color: "#9ca3af" }}>
              {screenshot?.name} (
              {((screenshot?.size || 0) / (1024 * 1024)).toFixed(2)} MB)
            </span>
          </div>
        )}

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
          disabled={submitting || activeCoins < 10}
          style={{
            padding: "12px",
            borderRadius: "10px",
            border: "none",
            background: "linear-gradient(135deg, #fbbf24, #f59e0b)",
            color: "#030712",
            fontFamily: '"JetBrains Mono", monospace',
            fontWeight: 800,
            cursor: "pointer",
          }}
        >
          {submitting
            ? "ပို့နေပါသည်..."
            : `✓ Submit ${
                activeChannel.shortLabel
              } Top-Up Request (MMK ${totalMMK.toLocaleString()} • ${activeCoins.toLocaleString()} Coins)`}
        </button>
      </form>

      {/* My Top-Up Requests */}
      <div
        style={{
          padding: "20px",
          borderRadius: "16px",
          background: "#0f172a",
          border: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        <h3 style={{ marginTop: 0 }}>My Top-Up Requests ({myRequests.length})</h3>

        {requestError && (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: "8px",
              background: "rgba(248, 113, 113, 0.14)",
              border: "1px solid rgba(248, 113, 113, 0.4)",
              color: "#fca5a5",
              fontSize: "13px",
              marginBottom: "12px",
            }}
          >
            {requestError}
          </div>
        )}

        {loadingRequests ? (
          <p style={{ color: "#9ca3af", margin: 0 }}>Loading requests...</p>
        ) : myRequests.length === 0 ? (
          <p style={{ color: "#9ca3af", margin: 0 }}>Top-up request မရှိသေးပါ။</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {myRequests.map((reqItem, idx) => {
              const reqCoins = Number(reqItem.coinsAmount || 0);
              const reqMMK =
                reqItem.amountMMK !== undefined && reqItem.amountMMK !== null
                  ? Number(reqItem.amountMMK)
                  : reqCoins * RATE_MMK_PER_COIN;
              const methodLabel = String(
                reqItem.paymentMethod || reqItem.provider || "kpay"
              ).toUpperCase();

              return (
                <div
                  key={reqItem._id || `${reqItem.transactionRef}-${idx}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    padding: "12px",
                    borderRadius: "10px",
                    background: "#030712",
                  }}
                >
                  <div>
                    <strong style={{ fontFamily: '"JetBrains Mono", monospace' }}>
                      [{methodLabel}] MMK {reqMMK.toLocaleString()} •{" "}
                      {reqCoins.toLocaleString()} Coins
                    </strong>
                    <div style={{ fontSize: "12.5px", color: "#9ca3af" }}>
                      Ref: {reqItem.transactionRef} • From: {reqItem.senderPhone}
                    </div>
                  </div>
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      fontSize: "12px",
                      fontWeight: 700,
                      background:
                        reqItem.status === "approved"
                          ? "rgba(52, 211, 153, 0.18)"
                          : reqItem.status === "rejected"
                          ? "rgba(248, 113, 113, 0.18)"
                          : "rgba(251, 191, 36, 0.18)",
                      color:
                        reqItem.status === "approved"
                          ? "#34d399"
                          : reqItem.status === "rejected"
                          ? "#f87171"
                          : "#fbbf24",
                    }}
                  >
                    {String(reqItem.status || "pending").toUpperCase()}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Coin → KPay / Wave Transfer (Cash Out) */}
      <CoinToWalletCashout />
    </div>
  );
};

export default BuyCoinsKPay;