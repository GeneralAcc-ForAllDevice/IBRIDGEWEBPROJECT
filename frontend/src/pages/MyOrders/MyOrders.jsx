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
      const cleaned = String(url || "")
        .trim()
        .replace(/\/+$/, "");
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
      <div className="my-orders-header">
        <h2>My Orders</h2>

        {activeToken && (
          <div className="my-orders-wallet-pill">
            Wallet: MMK {balanceMMK.toLocaleString()} •{" "}
            {numericCoins.toLocaleString()} Coins (1 Coin = 1 MMK)
          </div>
        )}
      </div>

      {!activeToken ? (
        <div className="my-orders-empty-card">
          <p>Order မှတ်တမ်းများ ကြည့်ရှုရန် Login ဝင်ပါ။</p>
          <button
            type="button"
            className="my-orders-login-btn"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("ibridge:open-login"))
            }
          >
            Login
          </button>
        </div>
      ) : loading ? (
        <div className="my-orders-state-msg loading">Orders loading...</div>
      ) : data.length === 0 ? (
        <div className="my-orders-empty-card">
          <p>Order မှတ်တမ်း မရှိသေးပါ။</p>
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
                <p className="my-orders-items">
                  <b>{formatItemsSummary(order.items)}</b>
                </p>

                <p className="my-orders-amount">
                  MMK {amountMMK.toLocaleString()} ({coinsUsed.toLocaleString()}{" "}
                  Coins)
                </p>

                <p className="my-orders-count">
                  Items: {Array.isArray(order.items) ? order.items.length : 0}
                </p>

                <p className="my-orders-status">
                  <span className="my-orders-dot">●</span>{" "}
                  <b>{order.status || "Order Processing"}</b>
                </p>

                <p className="my-orders-payment">{getPaymentLabel(order)}</p>

                <button
                  type="button"
                  className="my-orders-track-btn"
                  onClick={fetchOrders}
                >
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