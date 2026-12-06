import React, { useContext, useEffect, useState, useCallback } from "react";
import "./PlaceOrder.css";
import { StoreContext } from "../../context/StoreContext";
import axios from "axios";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const PlaceOrder = () => {
  const navigate = useNavigate();

  const {
    getTotalCartAmount,
    token,
    food_list,
    software_list,
    cartItems,
    setCartItems,
    url,
    coins,
    refreshCoins,
  } = useContext(StoreContext);

  const [deliveryFee, setDeliveryFee] = useState(2000);
  const [sellerName, setSellerName] = useState("");
  const [taxPercent, setTaxPercent] = useState(5);
  const [loadingQuote, setLoadingQuote] = useState(true);

  const [data, setData] = useState({
    name: "",
    phone: "",
    address: "",
  });
  const [payingWithCoins, setPayingWithCoins] = useState(false);

  const activeToken =
    token || (typeof window !== "undefined" ? localStorage.getItem("token") : "");

  const subtotal = Number(getTotalCartAmount?.() || 0);
  const activeDeliveryFee = subtotal === 0 ? 0 : Number(deliveryFee || 0);
  const totalAmountMMK = subtotal === 0 ? 0 : subtotal + activeDeliveryFee;
  const requiredCoins = Math.max(
    0,
    Math.ceil(totalAmountMMK / RATE_MMK_PER_COIN)
  );

  const normalizedTaxPercent = Math.max(0, Math.min(100, Number(taxPercent || 0)));
  const estimatedAdminTaxCoins =
    subtotal === 0 ? 0 : Math.round((subtotal * normalizedTaxPercent) / 100);
  const estimatedSellerNetCoins = Math.max(0, requiredCoins - estimatedAdminTaxCoins);

  const numericCoins = Number(coins ?? 0);
  const balanceMMK = numericCoins * RATE_MMK_PER_COIN;
  const hasEnoughCoins =
    subtotal > 0 && requiredCoins > 0 && numericCoins >= requiredCoins;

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

  const buildOrderItems = useCallback(() => {
    const items = [];
    const allProducts = [...(food_list || []), ...(software_list || [])];
    const safeCart = cartItems && typeof cartItems === "object" ? cartItems : {};

    allProducts.forEach((item) => {
      if (item?._id && Number(safeCart[item._id]) > 0) {
        items.push({ ...item, quantity: Number(safeCart[item._id]) });
      }
    });
    return items;
  }, [food_list, software_list, cartItems]);

  const fetchDeliveryQuote = useCallback(async () => {
    const orderItems = buildOrderItems();
    if (orderItems.length === 0) {
      setLoadingQuote(false);
      return;
    }

    try {
      const [quoteRes, configRes] = await Promise.all([
        axios
          .post(
            buildEndpoint("/api/coins/checkout-quote"),
            { items: orderItems },
            { timeout: 8000 }
          )
          .catch(() => null),
        axios
          .get(buildEndpoint("/api/economy/config"), { timeout: 8000 })
          .catch(() => null),
      ]);

      if (quoteRes?.data?.success && quoteRes.data?.data) {
        setDeliveryFee(Number(quoteRes.data.data.deliveryFee ?? 2000));
        setSellerName(quoteRes.data.data.sellerName || "");
        if (quoteRes.data.data.taxPercent !== undefined) {
          setTaxPercent(Number(quoteRes.data.data.taxPercent));
        }
      }

      if (configRes?.data?.success && configRes.data?.data?.taxPercent !== undefined) {
        setTaxPercent(Number(configRes.data.data.taxPercent));
      }
    } catch {
      // Keep fallback values if quote request fails
    } finally {
      setLoadingQuote(false);
    }
  }, [buildEndpoint, buildOrderItems]);

  const buildFormattedAddress = useCallback(
    () => ({
      firstName: data.name.trim(),
      lastName: "",
      phone: data.phone.trim(),
      street: data.address.trim(),
      city: "",
      state: "",
      zipcode: "",
      country: "Myanmar",
    }),
    [data]
  );

  useEffect(() => {
    if (!activeToken) {
      toast.error("Please Login first");
      navigate("/cart");
      return;
    }
    if (subtotal === 0) {
      toast.error("Please Add Items to Cart");
      navigate("/cart");
      return;
    }

    fetchDeliveryQuote();
    if (typeof refreshCoins === "function") {
      refreshCoins(activeToken);
      const pollId = setInterval(() => {
        refreshCoins(activeToken);
      }, 5000);
      return () => clearInterval(pollId);
    }
  }, [activeToken, subtotal, navigate, refreshCoins, fetchDeliveryQuote]);

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePaySellerWithCoins = async (event) => {
    if (event && typeof event.preventDefault === "function") {
      event.preventDefault();
    }

    if (!activeToken) {
      toast.error("Please Login first");
      window.dispatchEvent(new CustomEvent("ibridge:open-login"));
      return;
    }

    if (!data.name.trim() || !data.phone.trim() || !data.address.trim()) {
      toast.warning("ကျေးဇူးပြု၍ Delivery Information အပြည့်အစုံ ဖြည့်ပါ");
      return;
    }

    const orderItems = buildOrderItems();
    if (orderItems.length === 0 || requiredCoins < 1) {
      toast.warning("Cart ထဲတွင် Product မရှိပါ");
      return;
    }

    if (!hasEnoughCoins) {
      toast.error(
        `Coin မလုံလောက်ပါ။ လိုအပ်ချက်: MMK ${totalAmountMMK.toLocaleString()} (${requiredCoins.toLocaleString()} Coins)`
      );
      return;
    }

    setPayingWithCoins(true);
    try {
      const res = await axios.post(
        buildEndpoint("/api/coins/purchase-from-seller"),
        {
          items: orderItems,
          address: buildFormattedAddress(),
        },
        {
          headers: activeHeaders(),
          timeout: 8000,
        }
      );

      if (res.data?.success) {
        setCartItems?.({});
        if (typeof refreshCoins === "function") {
          await refreshCoins(activeToken);
        }
        toast.success(
          res.data.message ||
            `Seller သို့ MMK ${totalAmountMMK.toLocaleString()} (${requiredCoins.toLocaleString()} Coins) ပေးချေပြီးပါပြီ`
        );
        navigate("/myorders");
      } else {
        toast.error(res.data?.message || "Coin ဖြင့် ဝယ်ယူ၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          "Coin ဖြင့် Order တင်ရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setPayingWithCoins(false);
    }
  };

  return (
    <form className="place-order" onSubmit={handlePaySellerWithCoins}>
      <div className="place-order-left">
        <p className="title">Delivery Information</p>

        <input
          required
          name="name"
          value={data.name}
          onChange={onChangeHandler}
          type="text"
          placeholder="အမည် (Full Name)"
        />

        <input
          required
          name="phone"
          value={data.phone}
          onChange={onChangeHandler}
          type="tel"
          placeholder="ဖုန်းနံပါတ် (Phone Number)"
        />

        <textarea
          required
          name="address"
          value={data.address}
          onChange={onChangeHandler}
          rows="4"
          placeholder="ပို့ဆောင်ရမည့် လိပ်စာအပြည့်အစုံ (Delivery Address)"
        />
      </div>

      <div className="place-order-right">
        <div className="cart-total">
          <h2>Cart Totals (1 Coin = 1 MMK)</h2>

          <div
            style={{
              padding: "10px 12px",
              borderRadius: "10px",
              marginBottom: "12px",
              background: "rgba(251, 191, 36, 0.1)",
              border: "1px solid rgba(251, 191, 36, 0.35)",
              fontFamily: '"JetBrains Mono", monospace',
              fontSize: "13px",
              color: "#fef3c7",
            }}
          >
            Your Coin Wallet: MMK {balanceMMK.toLocaleString()} •{" "}
            {numericCoins.toLocaleString()} Coins
          </div>

          <div>
            <div className="cart-total-details">
              <p>Subtotals</p>
              <p>
                {subtotal.toLocaleString()} MMK ({subtotal.toLocaleString()} Coins)
              </p>
            </div>
            <hr />
            <div className="cart-total-details">
              <p>
                Delivery Fee{sellerName ? ` (${sellerName})` : ""}
              </p>
              <p>
                {loadingQuote
                  ? "Calculating..."
                  : `${activeDeliveryFee.toLocaleString()} MMK (${activeDeliveryFee.toLocaleString()} Coins)`}
              </p>
            </div>
            <hr />
            <div className="cart-total-details">
              <b>Total</b>
              <b>
                {totalAmountMMK.toLocaleString()} MMK (
                {requiredCoins.toLocaleString()} Coins)
              </b>
            </div>
          </div>

          <div
            style={{
              marginTop: "12px",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "rgba(52, 211, 153, 0.08)",
              border: "1px solid rgba(52, 211, 153, 0.25)",
              fontSize: "12px",
              color: "#d1d5db",
              fontFamily: '"JetBrains Mono", monospace',
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
              <span>Admin Tax ({normalizedTaxPercent}% from seller):</span>
              <span style={{ color: "#34d399" }}>
                {loadingQuote ? "..." : `${estimatedAdminTaxCoins.toLocaleString()} Coins`}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "8px",
                marginTop: "4px",
              }}
            >
              <span>Est. Seller Net Payout:</span>
              <span style={{ color: "#fbbf24" }}>
                {loadingQuote ? "..." : `${estimatedSellerNetCoins.toLocaleString()} Coins`}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={payingWithCoins || loadingQuote || !hasEnoughCoins}
            style={{
              background: hasEnoughCoins
                ? "linear-gradient(135deg, #fbbf24, #f59e0b)"
                : "rgba(255,255,255,0.08)",
              color: hasEnoughCoins ? "#030712" : "#9ca3af",
              border: "1px solid rgba(251, 191, 36, 0.55)",
              fontFamily: '"JetBrains Mono", monospace',
              fontWeight: 800,
              cursor: hasEnoughCoins ? "pointer" : "not-allowed",
            }}
          >
            {payingWithCoins
              ? "SELLER သို့ COIN ပေးချေနေပါသည်..."
              : `🪙 PAY SELLER WITH COINS (MMK ${totalAmountMMK.toLocaleString()} • ${requiredCoins.toLocaleString()} Coins)`}
          </button>

          {subtotal > 0 && !hasEnoughCoins && (
            <div
              style={{
                marginTop: "10px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "8px",
                fontSize: "12.5px",
                color: "#f87171",
              }}
            >
              <span>
                Coin {(requiredCoins - numericCoins).toLocaleString()} ထပ်လိုပါသည်
              </span>
              <button
                type="button"
                onClick={() => navigate("/buy-coins")}
                style={{
                  marginTop: 0,
                  padding: "6px 10px",
                  borderRadius: "8px",
                  background: "rgba(251, 191, 36, 0.16)",
                  color: "#fbbf24",
                  border: "1px solid rgba(251, 191, 36, 0.45)",
                  fontSize: "12px",
                }}
              >
                + Buy Coins (KPay)
              </button>
            </div>
          )}
        </div>
      </div>
    </form>
  );
};

export default PlaceOrder;