import React, { useContext, useEffect, useState, useCallback } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../context/StoreContext";

const SellerDeliveryAndTaxSettings = () => {
  const { url, token, user } = useContext(StoreContext) || {};
  const [deliveryFee, setDeliveryFee] = useState("2000");
  const [taxPercent, setTaxPercent] = useState("5");
  const [isAdmin, setIsAdmin] = useState(user?.role === "admin");
  const [savingFee, setSavingFee] = useState(false);
  const [savingTax, setSavingTax] = useState(false);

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

  useEffect(() => {
    if (!activeToken) return;

    const loadSettings = async () => {
      try {
        const [profileRes, configRes, sellerOrdersRes] = await Promise.all([
          axios
            .get(buildEndpoint("/api/user/profile"), { headers: activeHeaders() })
            .catch(() => null),
          axios.get(buildEndpoint("/api/economy/config")).catch(() => null),
          axios
            .get(buildEndpoint("/api/coins/seller-orders"), {
              headers: activeHeaders(),
            })
            .catch(() => null),
        ]);

        const fetchedUser = profileRes?.data?.user;
        if (fetchedUser) {
          setIsAdmin(fetchedUser.role === "admin");
          if (fetchedUser.deliveryFee !== undefined) {
            setDeliveryFee(String(fetchedUser.deliveryFee));
          }
        } else if (
          sellerOrdersRes?.data?.data?.deliveryFee !== undefined
        ) {
          setDeliveryFee(String(sellerOrdersRes.data.data.deliveryFee));
        }

        if (configRes?.data?.success && configRes.data?.data) {
          setTaxPercent(String(configRes.data.data.taxPercent ?? 5));
        }
      } catch {
        // Ignore transient errors
      }
    };

    loadSettings();
  }, [activeToken, buildEndpoint, activeHeaders]);

  const handleSaveDeliveryFee = async (e) => {
    e.preventDefault();
    const numericFee = Number(deliveryFee);
    if (!Number.isFinite(numericFee) || numericFee < 0) {
      toast.warning("Delivery fee ကို 0 သို့မဟုတ် 0 ထက်ကြီးသော ဂဏန်းထည့်ပါ");
      return;
    }

    setSavingFee(true);
    try {
      const res = await axios.post(
        buildEndpoint("/api/coins/seller-delivery-fee"),
        { deliveryFee: Math.round(numericFee) },
        { headers: activeHeaders() }
      );
      if (res.data?.success) {
        toast.success(res.data.message || "Delivery fee ပြောင်းလဲပြီးပါပြီ");
      } else {
        toast.error(res.data?.message || "Delivery fee ပြောင်း၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Delivery fee ပြောင်းရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setSavingFee(false);
    }
  };

  const handleSaveTaxRate = async (e) => {
    e.preventDefault();
    const numericTax = Number(taxPercent);
    if (!Number.isFinite(numericTax) || numericTax < 0 || numericTax > 100) {
      toast.warning("Admin Tax Rate ကို 0% မှ 100% အတွင်း ထည့်ပါ");
      return;
    }

    setSavingTax(true);
    try {
      const res = await axios.post(
        buildEndpoint("/api/economy/config/tax"),
        { taxPercent: numericTax },
        { headers: activeHeaders() }
      );
      if (res.data?.success) {
        toast.success(res.data.message || "Admin tax rate ပြောင်းလဲပြီးပါပြီ");
      } else {
        toast.error(res.data?.message || "Tax rate ပြောင်း၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Tax rate ပြောင်းရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setSavingTax(false);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "14px",
        padding: "18px",
        borderRadius: "16px",
        background: "rgba(15, 23, 42, 0.92)",
        border: "1px solid rgba(251, 191, 36, 0.3)",
        color: "#f3f4f6",
        fontFamily: '"Outfit", system-ui, -apple-system, sans-serif',
        marginBottom: "18px",
      }}
    >
      {/* Seller Delivery Fee Setting */}
      <form
        onSubmit={handleSaveDeliveryFee}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <strong style={{ color: "#fbbf24", fontSize: "15px" }}>
            Seller Delivery Fee (1 Coin = 1 MMK)
          </strong>
          <div style={{ fontSize: "12.5px", color: "#9ca3af", marginTop: "2px" }}>
            သင့်ဆိုင်မှ ပစ္စည်းဝယ်ယူသူများအတွက် ပို့ဆောင်ခ (0 ထားပါက Free Delivery) — Current Admin Tax: {taxPercent}%
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <input
            type="number"
            min="0"
            step="1"
            value={deliveryFee}
            onChange={(e) => setDeliveryFee(e.target.value)}
            placeholder="Delivery Fee (MMK)"
            style={{
              width: "150px",
              padding: "9px 12px",
              borderRadius: "8px",
              border: "1px solid rgba(251, 191, 36, 0.45)",
              background: "#030712",
              color: "#fef3c7",
              fontFamily: '"JetBrains Mono", monospace',
            }}
          />
          <button
            type="submit"
            disabled={savingFee}
            style={{
              padding: "9px 14px",
              borderRadius: "8px",
              border: "1px solid #fbbf24",
              background: "linear-gradient(135deg, #fbbf24, #f59e0b)",
              color: "#030712",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {savingFee ? "Saving..." : "Save Fee"}
          </button>
        </div>
      </form>

      {/* Admin-Only Tax Adjustment */}
      {isAdmin && (
        <form
          onSubmit={handleSaveTaxRate}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            paddingTop: "14px",
            borderTop: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <div>
            <strong style={{ color: "#34d399", fontSize: "15px" }}>
              Admin Platform Tax Rate (%)
            </strong>
            <div style={{ fontSize: "12.5px", color: "#9ca3af", marginTop: "2px" }}>
              Seller ရောင်းချမှုတိုင်းမှ Admin ထံသို့ ဖြတ်တောက်ပေးဆောင်ရမည့် အခွန်ရာခိုင်နှုန်း
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              placeholder="Tax %"
              style={{
                width: "110px",
                padding: "9px 12px",
                borderRadius: "8px",
                border: "1px solid rgba(52, 211, 153, 0.45)",
                background: "#030712",
                color: "#34d399",
                fontFamily: '"JetBrains Mono", monospace',
              }}
            />
            <button
              type="submit"
              disabled={savingTax}
              style={{
                padding: "9px 14px",
                borderRadius: "8px",
                border: "1px solid #34d399",
                background: "rgba(52, 211, 153, 0.18)",
                color: "#34d399",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {savingTax ? "Updating..." : "Update Tax %"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default SellerDeliveryAndTaxSettings;