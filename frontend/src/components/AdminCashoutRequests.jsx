import React, { useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const AdminCashoutRequests = ({ onActionComplete }) => {
  const { url, token, refreshCoins } = useContext(StoreContext) || {};
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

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

  const fetchCashoutRequests = useCallback(
    async (showSpinner = false) => {
      if (!activeToken) {
        setLoading(false);
        return;
      }
      if (showSpinner) setLoading(true);

      try {
        const res = await axios.get(
          buildEndpoint("/api/coin-cashout/admin/list"),
          {
            headers: activeHeaders(),
            timeout: 8000,
          }
        );

        if (res.data?.success && Array.isArray(res.data.data)) {
          setRequests(res.data.data);
          setErrorMsg("");
        } else {
          setErrorMsg(res.data?.message || "Cash-out requests ဖတ်၍မရပါ");
        }
      } catch (err) {
        setErrorMsg(
          err?.response?.data?.message ||
            "Admin Cash-Out Requests ဖတ်ရာတွင် အမှားရှိနေပါသည်"
        );
      } finally {
        setLoading(false);
      }
    },
    [activeToken, buildEndpoint, activeHeaders]
  );

  useEffect(() => {
    if (!activeToken) return;
    fetchCashoutRequests(true);

    const intervalId = setInterval(() => {
      fetchCashoutRequests(false);
    }, 3000);

    const handleSyncOnFocus = () => {
      if (document.visibilityState === "visible") {
        fetchCashoutRequests(false);
      }
    };

    window.addEventListener("focus", handleSyncOnFocus);
    document.addEventListener("visibilitychange", handleSyncOnFocus);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", handleSyncOnFocus);
      document.removeEventListener("visibilitychange", handleSyncOnFocus);
    };
  }, [activeToken, fetchCashoutRequests]);

  const handleAction = async (requestId, action) => {
    if (!requestId || actingId) return;
    setActingId(requestId);

    const endpoint =
      action === "approve"
        ? "/api/coin-cashout/admin/approve"
        : "/api/coin-cashout/admin/reject";

    try {
      const res = await axios.post(
        buildEndpoint(endpoint),
        { requestId },
        { headers: activeHeaders(), timeout: 8000 }
      );

      if (res.data?.success) {
        toast.success(
          res.data.message ||
            (action === "approve"
              ? "Cash-Out Request အတည်ပြုပြီးပါပြီ"
              : "Cash-Out Request ငြင်းပယ်ပြီး Coin ပြန်အမ်းပြီးပါပြီ")
        );
        await fetchCashoutRequests(false);
        if (typeof refreshCoins === "function") {
          await refreshCoins(activeToken);
        }
        if (typeof onActionComplete === "function") {
          await onActionComplete();
        }
      } else {
        toast.error(res.data?.message || "လုပ်ဆောင်၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "လုပ်ဆောင်ရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setActingId("");
    }
  };

  return (
    <div
      style={{
        padding: "20px",
        borderRadius: "16px",
        background: "rgba(15, 23, 42, 0.94)",
        border: "1px solid rgba(251, 191, 36, 0.35)",
        color: "#f3f4f6",
        fontFamily: '"Outfit", system-ui, -apple-system, sans-serif',
        marginTop: "20px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "14px",
        }}
      >
        <div>
          <h3 style={{ margin: 0, color: "#fbbf24" }}>
            Admin: Coin → KPay / Wave Cash-Out Requests ({requests.length})
          </h3>
          <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "#9ca3af" }}>
            1 Coin = 1 MMK — KPay/Wave သို့ ငွေလွှဲပြီး Approve နှိပ်ပါ (Reject
            နှိပ်ပါက User Coin ပြန်အမ်းပါမည်)။ Live auto-sync every 3s.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchCashoutRequests(true)}
          style={{
            padding: "8px 12px",
            borderRadius: "8px",
            border: "1px solid rgba(255,255,255,0.2)",
            background: "rgba(255,255,255,0.06)",
            color: "#f3f4f6",
            cursor: "pointer",
          }}
        >
          ↻ Refresh
        </button>
      </div>

      {errorMsg && (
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
          {errorMsg}
        </div>
      )}

      {loading ? (
        <p style={{ color: "#9ca3af", margin: 0 }}>Loading cash-out requests...</p>
      ) : requests.length === 0 ? (
        <p style={{ color: "#9ca3af", margin: 0 }}>
          Cash-out request မရှိသေးပါ။
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {requests.map((item) => {
            const coinsVal = Number(item.coinsAmount || 0);
            const mmkVal =
              item.amountMMK !== undefined && item.amountMMK !== null
                ? Number(item.amountMMK)
                : coinsVal * RATE_MMK_PER_COIN;
            const channel = String(item.paymentMethod || "kpay").toUpperCase();
            const status = String(item.status || "pending").toLowerCase();
            const isBusy = actingId === item._id;

            return (
              <div
                key={item._id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                  padding: "14px",
                  borderRadius: "12px",
                  background: "rgba(3, 7, 18, 0.75)",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <div
                  style={{ display: "flex", flexDirection: "column", gap: "4px" }}
                >
                  <div
                    style={{
                      fontFamily: '"JetBrains Mono", monospace',
                      fontWeight: 800,
                      color: channel === "WAVE" ? "#fbbf24" : "#38bdf8",
                    }}
                  >
                    [{channel}] MMK {mmkVal.toLocaleString()} (
                    {coinsVal.toLocaleString()} Coins)
                  </div>
                  <div style={{ fontSize: "13px", color: "#e5e7eb" }}>
                    User: <strong>{item.userName || "User"}</strong>{" "}
                    {item.userEmail ? `(${item.userEmail})` : ""}
                  </div>
                  <div style={{ fontSize: "12.5px", color: "#9ca3af" }}>
                    Receiver {channel} Phone:{" "}
                    <strong style={{ color: "#fef3c7" }}>
                      {item.receiverPhone}
                    </strong>
                    {item.receiverName ? ` • Name: ${item.receiverName}` : ""}
                  </div>
                  {item.note && (
                    <div style={{ fontSize: "12px", color: "#9ca3af" }}>
                      Note: {item.note}
                    </div>
                  )}
                </div>

                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      fontSize: "11.5px",
                      fontWeight: 700,
                      background:
                        status === "approved"
                          ? "rgba(52, 211, 153, 0.18)"
                          : status === "rejected"
                          ? "rgba(248, 113, 113, 0.18)"
                          : "rgba(251, 191, 36, 0.18)",
                      color:
                        status === "approved"
                          ? "#34d399"
                          : status === "rejected"
                          ? "#f87171"
                          : "#fbbf24",
                    }}
                  >
                    {status.toUpperCase()}
                  </span>

                  {status === "pending" && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAction(item._id, "approve")}
                        style={{
                          padding: "7px 12px",
                          borderRadius: "8px",
                          border: "1px solid #34d399",
                          background: "rgba(52, 211, 153, 0.2)",
                          color: "#34d399",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {isBusy ? "..." : "Approve"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAction(item._id, "reject")}
                        style={{
                          padding: "7px 12px",
                          borderRadius: "8px",
                          border: "1px solid #f87171",
                          background: "rgba(248, 113, 113, 0.2)",
                          color: "#f87171",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {isBusy ? "..." : "Reject"}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminCashoutRequests;