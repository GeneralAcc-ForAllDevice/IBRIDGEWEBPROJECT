import React, { useContext, useState } from "react";
import axios from "axios";
import { StoreContext } from "../../context/StoreContext";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import "./ServiceCenter.css";

const ServiceCenter = () => {
  const { url, token } = useContext(StoreContext);
  const navigate = useNavigate();

  const [codeInput, setCodeInput] = useState("");
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSearchCode = async (e) => {
    e.preventDefault();
    if (!codeInput.trim()) {
      toast.warning("ဆိုင်မှပေးထားသော Code နံပါတ် ရိုက်ထည့်ပါ");
      return;
    }
    setLoading(true);
    setTicket(null);
    try {
      const cleanedUrl = String(url || "").trim().replace(/\/+$/, "");
      const endpoint = cleanedUrl
        ? `${cleanedUrl}/api/repair/track`
        : "/api/repair/track";
      const res = await axios.post(endpoint, { query: codeInput });
      if (res.data?.success && res.data?.data) {
        setTicket(res.data.data);
      } else {
        toast.error(res.data?.message || "စက်မှတ်တမ်း ရှာမတွေ့ပါ");
      }
    } catch (err) {
      toast.error("Server နှင့် ချိတ်ဆက်၍မရပါ");
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadgeStyle = (status) => {
    if (status === "ပြင်ဆင်ပြီးပါပြီ") {
      return {
        background: "#dcfce7",
        color: "#15803d",
        border: "1px solid #86efac",
        icon: "✅",
      };
    }
    if (status === "ပြင်ဆင်နေဆဲ") {
      return {
        background: "#fff4ec",
        color: "#c2410c",
        border: "1px solid #ffd5b8",
        icon: "🔧",
      };
    }
    return {
      background: "#fee2e2",
      color: "#b91c1c",
      border: "1px solid #fca5a5",
      icon: "⏳",
    };
  };

  const handleChatTechnician = () => {
    if (!token) {
      toast.info("Service ဆရာနှင့် Chat ပြောရန် Login အရင်ဝင်ပါ");
      return;
    }
    navigate("/chat", { state: { sellerId: ticket?.technicianUserId } });
  };

  return (
    <div className="srv-page">
      {/* Header Banner */}
      <div className="srv-hero">
        <span className="srv-badge">● IBRIDGE REPAIR TRACKING SYSTEM</span>
        <h1>စက်ပြင်အခြေအနေ စစ်ဆေးရန်</h1>
        <p>
          ဆိုင်တွင် စက်လာအပ်စဉ်က ပေးထားသော{" "}
          <strong>VOUNCHER Code နံပါတ်</strong> ကို အောက်ပါအကွက်တွင် ရိုက်ထည့်ပြီး
          မိမိစက် ပြင်ဆင်ပြီး/မပြီး အခြေအနေနှင့် Service ဆရာထံ
          တိုက်ရိုက်ဆက်သွယ် မေးမြန်းနိုင်ပါသည်။
        </p>
      </div>

      {/* Code Search Box */}
      <div className="srv-tracker-card">
        <h3>🔍 Enter VOUNCHER Code (စက်နံပါတ် ရိုက်ထည့်ပါ)</h3>
        <form onSubmit={handleSearchCode} className="srv-track-form">
          <input
            type="text"
            placeholder="ဥပမာ - 1234"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            className="srv-track-input"
          />
          <button type="submit" disabled={loading} className="srv-track-btn">
            {loading ? "ရှာဖွေနေသည်..." : "စစ်ဆေးမည်"}
          </button>
        </form>

        {/* Search Result Card */}
        {ticket &&
          (() => {
            const badge = getStatusBadgeStyle(ticket.status);
            return (
              <div className="srv-track-result">
                <div className="srv-result-head">
                  <div>
                    <span className="srv-code-label">
                      CODE: {ticket.trackingCode}
                    </span>
                    <h2 className="srv-device-title">{ticket.deviceModel}</h2>
                  </div>

                  <span
                    className="srv-status-pill"
                    style={{
                      background: badge.background,
                      color: badge.color,
                      border: badge.border,
                    }}
                  >
                    {badge.icon} {ticket.status}
                  </span>
                </div>

                <div className="srv-details-grid">
                  <div>
                    <strong>👤 Customer:</strong> {ticket.customerName}
                  </div>
                  <div>
                    <strong>💰 ခန့်မှန်းကျသင့်ငွေ:</strong>{" "}
                    <span className="srv-cost-val">{ticket.estimatedCost}</span>
                  </div>
                  <div>
                    <strong>🔧 ပြဿနာ:</strong>{" "}
                    {ticket.issueDescription || "အထွေထွေ စစ်ဆေးပြုပြင်ခြင်း"}
                  </div>
                  <div>
                    <strong>📅 လက်ခံသည့်ရက်:</strong>{" "}
                    {ticket.createdAt
                      ? new Date(ticket.createdAt).toLocaleDateString()
                      : "-"}
                  </div>
                </div>

                {ticket.technicianNote && (
                  <div className="srv-tech-note">
                    <strong>📝 Service ဆရာ၏ မှတ်ချက်:</strong>
                    <span>{ticket.technicianNote}</span>
                  </div>
                )}

                {/* Service ဆရာကို တိုက်ရိုက်ဆက်သွယ်မေးမြန်းရန် Box */}
                <div className="srv-tech-box">
                  <div>
                    <span className="srv-tech-tag">ASSIGNED TECHNICIAN</span>
                    <strong className="srv-tech-name">
                      👨‍🔧 {ticket.technicianName}
                    </strong>
                    <span className="srv-tech-phone">
                      📞 {ticket.technicianPhone}
                    </span>
                  </div>

                  <div className="srv-tech-actions">
                    {ticket.technicianPhone && (
                      <a
                        href={`tel:${ticket.technicianPhone}`}
                        className="srv-call-btn"
                      >
                        📞 ဖုန်းဆက်မေးရန်
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleChatTechnician}
                      className="srv-chat-btn"
                    >
                      💬 Service ဆရာနှင့် Chat မေးရန်
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
      </div>
    </div>
  );
};

export default ServiceCenter;