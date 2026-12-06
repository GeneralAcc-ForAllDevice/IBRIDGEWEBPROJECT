import React, { useContext, useEffect, useState, useCallback } from "react";
import "./MyOrders.css";
import axios from "axios";
import { StoreContext } from "../../context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const MyOrders = () => {
  const { url, token, coins, refreshCoins } = useContext(StoreContext) || {};
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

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

  const fetchOrders = useCallback(async () => {
    if (!activeToken) {
      setData([]);
      setLoading(false);
      return;
    }

    try {
      const response = await axios.post(
        buildEndpoint("/api/order/userorders"),
        {},
        {
          headers: {
            token: activeToken,
            Authorization: `Bearer ${activeToken}`,
          },
          timeout: 8000,
        }
      );

      if (response.data?.success && Array.isArray(response.data.data)) {
        setData([...response.data.data].reverse());
      }
    } catch {
      // Keep existing orders visible on transient network hiccups
    } finally {
      setLoading(false);
    }
  }, [activeToken, buildEndpoint]);

  useEffect(() => {
    if (!activeToken) {
      setLoading(false);
      return;
    }

    fetchOrders();
    if (typeof refreshCoins === "function") {
      refreshCoins(activeToken);
    }

    const pollId = setInterval(() => {
      fetchOrders();
      if (typeof refreshCoins === "function") {
        refreshCoins(activeToken);
      }
    }, 5000);

    return () => clearInterval(pollId);
  }, [activeToken, fetchOrders, refreshCoins]);

  const formatItemsSummary = (items = []) => {
    if (!Array.isArray(items) || items.length === 0) return "Order Items";
    return items
      .map((item) => `${item.name || "Item"} x ${Number(item.quantity || 1)}`)
      .join(", ");
  };

  const getPaymentLabel = (order) => {
    const method = String(order?.paymentMethod || "").toLowerCase();
    if (method === "coins_to_seller" || method === "coins") {
      return "Paid with Coins to Seller";
    }
    return order?.payment ? "Paid" : "Coin Payment";
  };

  return (
    <div className="my-orders">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "18px",
        }}
      >
        <h2 style={{ margin: 0 }}>My Orders</h2>

        {activeToken && (
          <div
            style={{
              padding: "8px 14px",
              borderRadius: "10px",
              background: "rgba(251, 191, 36, 0.12)",
              border: "1px solid rgba(251, 191, 36, 0.4)",
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: "13px",
              color: "#fef3c7",
            }}
          >
            Wallet: MMK {balanceMMK.toLocaleString()} •{" "}
            {numericCoins.toLocaleString()} Coins (1 Coin = 1 MMK)
          </div>
        )}
      </div>

      {!activeToken ? (
        <div
          style={{
            padding: "24px",
            borderRadius: "12px",
            background: "rgba(15, 23, 42, 0.85)",
            border: "1px solid rgba(255,255,255,0.12)",
            textAlign: "center",
          }}
        >
          <p style={{ margin: "0 0 12px" }}>
            Order မှတ်တမ်းများ ကြည့်ရှုရန် Login ဝင်ပါ။
          </p>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("ibridge:open-login"))}
            style={{
              padding: "9px 16px",
              borderRadius: "8px",
              border: "1px solid #fbbf24",
              background: "linear-gradient(135deg, #fbbf24, #f59e0b)",
              color: "#030712",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Login
          </button>
        </div>
      ) : loading ? (
        <div style={{ padding: "24px", color: "#fbbf24" }}>
          Orders loading...
        </div>
      ) : data.length === 0 ? (
        <div style={{ padding: "24px", color: "#9ca3af" }}>
          Order မှတ်တမ်း မရှိသေးပါ။
        </div>
      ) : (
        <div className="container">
          {data.map((order, index) => {
            const amountMMK = Number(order?.amount || 0);
            const coinsUsed = Number(
              order?.coinsPaid ?? Math.ceil(amountMMK / RATE_MMK_PER_COIN)
            );

            return (
              <div key={order._id || index} className="my-orders-order">
                <p>
                  <b>{formatItemsSummary(order.items)}</b>
                </p>

                <p>
                  MMK {amountMMK.toLocaleString()} ({coinsUsed.toLocaleString()} Coins)
                </p>

                <p>Items: {Array.isArray(order.items) ? order.items.length : 0}</p>

                <p>
                  <span>●</span> <b>{order.status || "Order Processing"}</b>
                </p>

                <p
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: "12px",
                    color: "#34d399",
                  }}
                >
                  {getPaymentLabel(order)}
                </p>

                <button type="button" onClick={fetchOrders}>
                  Track Order
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyOrders;