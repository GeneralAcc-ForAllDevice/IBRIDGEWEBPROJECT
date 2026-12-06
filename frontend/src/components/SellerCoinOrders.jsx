import React, { useContext, useEffect, useState, useCallback, useRef } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK
const ORDER_STATUSES = ["Order Processing", "Out for Delivery", "Delivered"];

const SellerCoinOrders = () => {
  const { url, token, coins, refreshCoins } = useContext(StoreContext) || {};
  const [orders, setOrders] = useState([]);
  const [totalCoinsEarned, setTotalCoinsEarned] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const fetchingRef = useRef(false);

  const activeToken =
    token || (typeof window !== "undefined" ? localStorage.getItem("token") : "");

  const numericCoins = Number(coins ?? 0);
  const balanceMMK = numericCoins * RATE_MMK_PER_COIN;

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

  const fetchSellerOrders = useCallback(async () => {
    if (!activeToken) {
      setOrders([]);
      setLoading(false);
      return;
    }
    if (fetchingRef.current) return;

    fetchingRef.current = true;
    try {
      const res = await axios.get(buildEndpoint("/api/coins/seller-orders"), {
        headers: activeHeaders(),
        timeout: 8000,
      });

      if (res.data?.success) {
        const list = Array.isArray(res.data?.data?.orders)
          ? res.data.data.orders
          : [];
        setOrders(list);
        setTotalCoinsEarned(Number(res.data?.data?.totalCoinsEarned ?? 0));
      }
    } catch {
      // Keep current list on transient network error
    } finally {
      fetchingRef.current = false;
      setLoading(false);
    }
  }, [activeToken, buildEndpoint, activeHeaders]);

  useEffect(() => {
    if (!activeToken) {
      setLoading(false);
      return;
    }

    fetchSellerOrders();
    if (typeof refreshCoins === "function") {
      refreshCoins(activeToken);
    }

    const pollId = setInterval(() => {
      fetchSellerOrders();
      if (typeof refreshCoins === "function") {
        refreshCoins(activeToken);
      }
    }, 5000);

    return () => clearInterval(pollId);
  }, [activeToken, fetchSellerOrders, refreshCoins]);

  const handleStatusChange = async (orderId, nextStatus) => {
    if (!orderId || !nextStatus) return;
    setUpdatingId(String(orderId));

    try {
      const res = await axios.post(
        buildEndpoint("/api/order/status"),
        { orderId, status: nextStatus },
        {
          headers: activeHeaders(),
          timeout: 8000,
        }
      );

      if (res.data?.success) {
        toast.success(`Order status updated: ${nextStatus}`);
        setOrders((prev) =>
          prev.map((o) =>
            String(o._id) === String(orderId) ? { ...o, status: nextStatus } : o
          )
        );
      } else {
        toast.error(res.data?.message || "Status update failed");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Failed to update order status"
      );
    } finally {
      setUpdatingId("");
    }
  };

  const formatItemsSummary = (items = []) => {
    if (!Array.isArray(items) || items.length === 0) return "Order Items";
    return items
      .map((item) => `${item.name || "Item"} x ${Number(item.quantity || 1)}`)
      .join(", ");
  };

  return (
    <div
      style={{
        padding: "20px",
        borderRadius: "16px",
        background: "#0f172a",
        border: "1px solid rgba(52, 211, 153, 0.3)",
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
          marginBottom: "16px",
        }}
      >
        <div>
          <h3 style={{ margin: 0, color: "#34d399" }}>
            Seller Coin Sales & Incoming Orders
          </h3>
          <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#9ca3af" }}>
            1 Coin = 1 MMK — Buyer များ Coin ဖြင့် ဝယ်ယူထားသော Order များ
          </p>
        </div>

        <div
          style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: "12.5px",
          }}
        >
          <span
            style={{
              padding: "8px 12px",
              borderRadius: "10px",
              background: "rgba(52, 211, 153, 0.14)",
              border: "1px solid rgba(52, 211, 153, 0.4)",
              color: "#34d399",
              fontWeight: 700,
            }}
          >
            Sales Earned: MMK{" "}
            {(totalCoinsEarned * RATE_MMK_PER_COIN).toLocaleString()} •{" "}
            {totalCoinsEarned.toLocaleString()} Coins
          </span>

          <span
            style={{
              padding: "8px 12px",
              borderRadius: "10px",
              background: "rgba(251, 191, 36, 0.12)",
              border: "1px solid rgba(251, 191, 36, 0.4)",
              color: "#fbbf24",
              fontWeight: 700,
            }}
          >
            Wallet: MMK {balanceMMK.toLocaleString()} •{" "}
            {numericCoins.toLocaleString()} Coins
          </span>
        </div>
      </div>

      {!activeToken ? (
        <p style={{ color: "#9ca3af", margin: 0 }}>
          Seller Order များ ကြည့်ရှုရန် Login ဝင်ပါ။
        </p>
      ) : loading ? (
        <p style={{ color: "#fbbf24", margin: 0 }}>
          Loading seller coin orders...
        </p>
      ) : orders.length === 0 ? (
        <p style={{ color: "#9ca3af", margin: 0 }}>
          Coin ဖြင့် ဝယ်ယူထားသော Seller Order မရှိသေးပါ။
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {orders.map((order, idx) => {
            const coinsReceived = Number(
              order?.sellerNetCoins ??
                order?.coinsPaid ??
                Math.ceil(Number(order?.amount || 0) / RATE_MMK_PER_COIN)
            );
            const mmkValue = coinsReceived * RATE_MMK_PER_COIN;
            const buyerAddr = order?.address || {};
            const currentStatus = order?.status || "Order Processing";

            return (
              <div
                key={order._id || idx}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  background: "#030712",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <div style={{ flex: "1 1 260px" }}>
                  <div style={{ fontWeight: 700, fontSize: "14px" }}>
                    {formatItemsSummary(order.items)}
                  </div>
                  <div
                    style={{
                      fontSize: "12.5px",
                      color: "#9ca3af",
                      marginTop: "4px",
                    }}
                  >
                    Buyer: {buyerAddr.firstName || "Customer"}
                    {buyerAddr.phone ? ` • ${buyerAddr.phone}` : ""}
                    {buyerAddr.street ? ` • ${buyerAddr.street}` : ""}
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                    fontFamily: '"JetBrains Mono", monospace',
                  }}
                >
                  <div style={{ textAlign: "right" }}>
                    <div
                      style={{
                        color: "#34d399",
                        fontWeight: 800,
                        fontSize: "13.5px",
                      }}
                    >
                      +MMK {mmkValue.toLocaleString()} (
                      {coinsReceived.toLocaleString()} Coins)
                    </div>
                    <div
                      style={{
                        color: "#fbbf24",
                        fontSize: "11.5px",
                        marginTop: "2px",
                      }}
                    >
                      Paid in Coins
                    </div>
                  </div>

                  <select
                    value={currentStatus}
                    disabled={updatingId === String(order._id)}
                    onChange={(e) => handleStatusChange(order._id, e.target.value)}
                    aria-label="Update Order Status"
                    style={{
                      padding: "7px 10px",
                      borderRadius: "8px",
                      border: "1px solid rgba(52, 211, 153, 0.45)",
                      background: "#0f172a",
                      color: "#fef3c7",
                      fontFamily: '"JetBrains Mono", monospace',
                      fontSize: "12px",
                      cursor: "pointer",
                    }}
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SellerCoinOrders;