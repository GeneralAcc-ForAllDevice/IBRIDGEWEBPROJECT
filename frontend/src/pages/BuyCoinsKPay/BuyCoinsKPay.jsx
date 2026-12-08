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
    accent: "#0284c7",
    bg: "#f0f9ff",
    border: "#bae6fd",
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
    accent: "#d97706",
    bg: "#fffbeb",
    border: "#fde68a",
  },
};

const cardStyle = {
  padding: "20px",
  borderRadius: "14px",
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  marginBottom: "18px",
  boxShadow: "0 2px 8px rgba(17, 24, 39, 0.03)",
};

const inputStyle = {
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid #d1d5db",
  background: "#f9fafb",
  color: "#111827",
  fontSize: "13.5px",
  outline: "none",
  boxSizing: "border-box",
};

const copyBtnStyle = {
  padding: "6px 12px",
  borderRadius: "8px",
  border: "1px solid #d1d5db",
  background: "#ffffff",
  color: "#111827",
  fontSize: "12px",
  fontWeight: 700,
  cursor: "pointer",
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
      const cleanedUrl = String(url || "")
        .trim()
        .replace(/\/+$/, "");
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
        margin: "24px auto",
        padding: "0 16px 84px",
        color: "#111827",
        boxSizing: "border-box",
      }}
    >
      {/* Header Banner */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          padding: "20px",
          borderRadius: "14px",
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          marginBottom: "18px",
          boxShadow: "0 2px 10px rgba(17, 24, 39, 0.04)",
        }}
      >
        <div>
          <h2 style={{ margin: 0, color: "#111827", fontWeight: 800 }}>
            Buy Coins via KPay or Wave &amp; Contact Admin
          </h2>
          <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "#6b7280" }}>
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
              background: "#fff4ec",
              border: "1px solid #ffd5b8",
              fontWeight: 800,
              color: "#ea580c",
              fontSize: "13px",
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
              border: "1px solid #d1d5db",
              background: "#f9fafb",
              color: "#111827",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            ← Profile
          </button>
        </div>
      </div>

      {/* Step 0: Choose KPay or Wave */}
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0, fontSize: "16px", fontWeight: 800 }}>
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
                    : "1px solid #e5e7eb",
                  background: selected ? ch.bg : "#f9fafb",
                  color: "#111827",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    fontSize: "15px",
                    fontWeight: 800,
                    color: ch.accent,
                  }}
                >
                  {ch.label}
                </div>
                <div
                  style={{
                    fontSize: "12.5px",
                    color: "#4b5563",
                    marginTop: "4px",
                    fontWeight: 600,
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
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0, fontSize: "16px", fontWeight: 800 }}>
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
                    ? "2px solid #ff6a00"
                    : "1px solid #e5e7eb",
                  background: isSelected ? "#fff4ec" : "#f9fafb",
                  color: "#111827",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div
                  style={{
                    fontSize: "11px",
                    color: "#ff6a00",
                    fontWeight: 800,
                  }}
                >
                  {pkg.label}
                </div>
                <div
                  style={{
                    fontSize: "18px",
                    fontWeight: 800,
                    marginTop: "4px",
                    color: "#111827",
                  }}
                >
                  MMK {pkg.mmk.toLocaleString()}
                </div>
                <div
                  style={{
                    fontSize: "12.5px",
                    color: "#15803d",
                    fontWeight: 700,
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
            fontWeight: 600,
            color: "#374151",
          }}
        >
          <input
            type="checkbox"
            checked={useCustom}
            onChange={(e) => setUseCustom(e.target.checked)}
            style={{ accentColor: "#ff6a00" }}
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
              ...inputStyle,
              marginTop: "10px",
              width: "100%",
            }}
          />
        )}

        <div
          style={{
            marginTop: "14px",
            padding: "12px 14px",
            borderRadius: "10px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <span style={{ color: "#166534", fontWeight: 600 }}>
            လွှဲရမည့် {activeChannel.shortLabel} ငွေပမာဏ:
          </span>
          <strong
            style={{
              fontSize: "17px",
              color: "#15803d",
            }}
          >
            MMK {totalMMK.toLocaleString()} ({activeCoins.toLocaleString()} Coins)
          </strong>
        </div>
      </div>

      {/* Step 2: Account Details */}
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0, fontSize: "16px", fontWeight: 800 }}>
          2. {activeChannel.label} ငွေလွှဲရန် အချက်အလက် &amp; Admin ဆက်သွယ်ရန်
        </h3>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
            }}
          >
            <div>
              <div style={{ fontSize: "12px", color: "#6b7280" }}>
                {activeChannel.shortLabel} Account Name
              </div>
              <strong>{activeChannel.accountName}</strong>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy(activeChannel.accountName, "Account Name")
              }
              style={copyBtnStyle}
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
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
            }}
          >
            <div>
              <div style={{ fontSize: "12px", color: "#6b7280" }}>
                {activeChannel.shortLabel} Phone Number
              </div>
              <strong>{activeChannel.phone}</strong>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  activeChannel.phone,
                  `${activeChannel.shortLabel} Phone`
                )
              }
              style={copyBtnStyle}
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
              background: "#fff4ec",
              border: "1px dashed #ff6a00",
            }}
          >
            <div>
              <div style={{ fontSize: "12px", color: "#c2410c", fontWeight: 700 }}>
                Transfer Note / Reference Code
              </div>
              <strong style={{ color: "#111827" }}>{referenceCode}</strong>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(referenceCode, "Reference Code")}
              style={copyBtnStyle}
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
              border: "1px solid #bbf7d0",
              background: "#f0fdf4",
              color: "#15803d",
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
              border: "1px solid #ffd5b8",
              background: "#fff4ec",
              color: "#ea580c",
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
          ...cardStyle,
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800 }}>
          3. {activeChannel.shortLabel} ငွေလွှဲပြီးကြောင်း Request တင်ရန်
        </h3>

        <input
          type="tel"
          placeholder={activeChannel.phonePlaceholder}
          value={senderPhone}
          onChange={(e) => setSenderPhone(e.target.value)}
          required
          style={inputStyle}
        />

        <input
          type="text"
          placeholder={activeChannel.txPlaceholder}
          value={transactionRef}
          onChange={(e) => setTransactionRef(e.target.value)}
          required
          style={inputStyle}
        />

        <label style={{ fontSize: "13.5px", fontWeight: 600, color: "#374151" }}>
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
                border: "1px solid #e5e7eb",
              }}
            />
            <span style={{ fontSize: "12.5px", color: "#6b7280" }}>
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
          style={inputStyle}
        />

        <button
          type="submit"
          disabled={submitting || activeCoins < 10}
          style={{
            padding: "12px 16px",
            borderRadius: "999px",
            border: "none",
            background: "linear-gradient(90deg, #ff7a1a 0%, #ff4d00 100%)",
            color: "#ffffff",
            fontWeight: 800,
            fontSize: "13.5px",
            cursor: submitting || activeCoins < 10 ? "not-allowed" : "pointer",
            opacity: submitting || activeCoins < 10 ? 0.65 : 1,
            boxShadow: "0 6px 16px rgba(255, 106, 0, 0.24)",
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
      <div style={cardStyle}>
        <h3 style={{ marginTop: 0, fontSize: "16px", fontWeight: 800 }}>
          My Top-Up Requests ({myRequests.length})
        </h3>

        {requestError && (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: "8px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#b91c1c",
              fontSize: "13px",
              marginBottom: "12px",
            }}
          >
            {requestError}
          </div>
        )}

        {loadingRequests ? (
          <p style={{ color: "#6b7280", margin: 0 }}>Loading requests...</p>
        ) : myRequests.length === 0 ? (
          <p style={{ color: "#6b7280", margin: 0 }}>Top-up request မရှိသေးပါ။</p>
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
              const statusText = String(reqItem.status || "pending").toLowerCase();

              return (
                <div
                  key={reqItem._id || `${reqItem.transactionRef}-${idx}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    padding: "12px 14px",
                    borderRadius: "10px",
                    background: "#f9fafb",
                    border: "1px solid #e5e7eb",
                  }}
                >
                  <div>
                    <strong style={{ color: "#111827" }}>
                      [{methodLabel}] MMK {reqMMK.toLocaleString()} •{" "}
                      {reqCoins.toLocaleString()} Coins
                    </strong>
                    <div style={{ fontSize: "12.5px", color: "#6b7280" }}>
                      Ref: {reqItem.transactionRef} • From: {reqItem.senderPhone}
                    </div>
                  </div>
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      fontSize: "11.5px",
                      fontWeight: 800,
                      background:
                        statusText === "approved"
                          ? "#dcfce7"
                          : statusText === "rejected"
                          ? "#fee2e2"
                          : "#fff4ec",
                      color:
                        statusText === "approved"
                          ? "#15803d"
                          : statusText === "rejected"
                          ? "#b91c1c"
                          : "#c2410c",
                    }}
                  >
                    {statusText.toUpperCase()}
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