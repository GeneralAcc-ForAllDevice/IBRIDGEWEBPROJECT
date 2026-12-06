import React, { useContext, useState, useEffect, useCallback } from "react";
import "./Profile.css";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../../context/StoreContext";
import { useNavigate } from "react-router-dom";
import SellerCoinOrders from "../../components/SellerCoinOrders";
import SellerDeliveryAndTaxSettings from "../../components/SellerDeliveryAndTaxSettings";

const COIN_TO_MMK_RATE = 1; // 1 Coin = 1 MMK

const Profile = () => {
  const { url, token, coins, coinLogs, refreshCoins } = useContext(StoreContext);
  const navigate = useNavigate();

  // Default to "edit" tab when opening Profile
  const [activeTab, setActiveTab] = useState("edit");

  // --- User Profile Edit States ---
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileProgress, setProfileProgress] = useState(0);
  const [profileImage, setProfileImage] = useState(null);
  const [existingAvatar, setExistingAvatar] = useState("");
  const [userData, setUserData] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    bio: "",
    newPassword: "",
  });

  // --- Listings & Orders States ---
  const [myItems, setMyItems] = useState([]);
  const [mySoftwares, setMySoftwares] = useState([]);
  const [incomingOrders, setIncomingOrders] = useState([]);

  const [itemImage, setItemImage] = useState(false);
  const [itemLoading, setItemLoading] = useState(false);
  const [itemProgress, setItemProgress] = useState(0);
  const [itemData, setItemData] = useState({
    name: "",
    description: "",
    price: "",
    category: "RAM",
  });

  const [softImage, setSoftImage] = useState(false);
  const [softwareFile, setSoftwareFile] = useState(false);
  const [softLoading, setSoftLoading] = useState(false);
  const [softProgress, setSoftProgress] = useState(0);
  const [softData, setSoftData] = useState({
    name: "",
    description: "",
    category: "Operating System",
    version: "",
    platform: "Windows",
  });

  const activeToken =
    token || (typeof window !== "undefined" ? localStorage.getItem("token") : "");

  const buildEndpoint = useCallback(
    (path) => {
      const cleaned = String(url || "").trim().replace(/\/+$/, "");
      return cleaned ? `${cleaned}${path}` : path;
    },
    [url]
  );

  const buildImageSrc = useCallback(
    (image, fallback = "https://placehold.co/80") => {
      if (!image) return fallback;
      if (String(image).startsWith("http")) return image;
      const cleaned = String(url || "").trim().replace(/\/+$/, "");
      return cleaned ? `${cleaned}/images/${image}` : `/images/${image}`;
    },
    [url]
  );

  const activeHeaders = useCallback(() => {
    const t =
      activeToken ||
      (typeof window !== "undefined" ? localStorage.getItem("token") : "");
    return t ? { token: t, Authorization: `Bearer ${t}` } : {};
  }, [activeToken]);

  const renderProgressBar = (progress, label) => (
    <div className="profile-progress-wrap">
      <div className="profile-progress-header">
        <span>
          {progress < 100 ? label : "Server တွင် သိမ်းဆည်းနေပါသည်..."}
        </span>
        <span className="profile-progress-pct">{progress}%</span>
      </div>
      <div className="profile-progress-track">
        <div
          className={`profile-progress-fill ${progress === 100 ? "complete" : ""}`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );

  const fetchUserProfile = useCallback(async () => {
    if (!activeToken) return;
    try {
      const res = await axios.get(buildEndpoint("/api/user/profile"), {
        headers: activeHeaders(),
      });
      if (res.data?.success) {
        const user = res.data.user || {};
        setUserData({
          name: user.name || "",
          email: user.email || "",
          phone: user.phone || "",
          address: user.address || "",
          bio: user.bio || "",
          newPassword: "",
        });
        setExistingAvatar(user.avatar || "");
      }
      if (typeof refreshCoins === "function") {
        await refreshCoins(activeToken);
      }
    } catch (error) {
      console.log("Profile fetch error:", error);
    }
  }, [activeToken, buildEndpoint, activeHeaders, refreshCoins]);

  const fetchUserListings = useCallback(async () => {
    if (!activeToken) return;
    try {
      const [itemRes, softRes, orderRes] = await Promise.all([
        axios
          .post(buildEndpoint("/api/food/user-list"), {}, { headers: activeHeaders() })
          .catch(() => null),
        axios
          .post(
            buildEndpoint("/api/software/user-list"),
            {},
            { headers: activeHeaders() }
          )
          .catch(() => null),
        axios
          .post(
            buildEndpoint("/api/order/seller-orders"),
            {},
            { headers: activeHeaders() }
          )
          .catch(() => null),
      ]);

      if (itemRes?.data?.success) {
        setMyItems(Array.isArray(itemRes.data.data) ? itemRes.data.data : []);
      }
      if (softRes?.data?.success) {
        setMySoftwares(
          Array.isArray(softRes.data.data) ? softRes.data.data : []
        );
      }
      if (orderRes?.data?.success) {
        setIncomingOrders(
          Array.isArray(orderRes.data.data) ? orderRes.data.data : []
        );
      }
    } catch (error) {
      console.log(error);
    }
  }, [activeToken, buildEndpoint, activeHeaders]);

  useEffect(() => {
    if (!activeToken) {
      toast.error("ကျေးဇူးပြု၍ Login အရင်ဝင်ပါ");
      navigate("/");
      return;
    }

    fetchUserProfile();
    fetchUserListings();

    const pollId = setInterval(() => {
      if (typeof refreshCoins === "function") {
        refreshCoins(activeToken);
      }
    }, 5000);

    return () => clearInterval(pollId);
  }, [activeToken, navigate, fetchUserProfile, fetchUserListings, refreshCoins]);

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileProgress(0);

    const formData = new FormData();
    formData.append("name", userData.name);
    formData.append("email", userData.email);
    formData.append("phone", userData.phone);
    formData.append("address", userData.address);
    formData.append("bio", userData.bio);
    if (userData.newPassword) {
      formData.append("password", userData.newPassword);
    }
    if (profileImage) {
      formData.append("avatar", profileImage);
    }

    try {
      const response = await axios.post(
        buildEndpoint("/api/user/update"),
        formData,
        {
          headers: activeHeaders(),
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percent = Math.round(
                (progressEvent.loaded * 100) / progressEvent.total
              );
              setProfileProgress(percent);
            }
          },
        }
      );

      if (response.data?.success) {
        toast.success("Profile အချက်အလက်များ ပြင်ဆင်ပြီးပါပြီ");
        setProfileImage(null);
        setUserData((prev) => ({ ...prev, newPassword: "" }));
        fetchUserProfile();
      } else {
        toast.error(response.data?.message || "ပြင်ဆင်ရာတွင် အမှားရှိနေပါသည်");
      }
    } catch (error) {
      toast.error("Server နှင့် ချိတ်ဆက်ရာတွင် အမှားရှိနေပါသည်");
    } finally {
      setProfileLoading(false);
      setProfileProgress(0);
    }
  };

  const handleItemSubmit = async (e) => {
    e.preventDefault();
    if (!itemImage) {
      toast.error("ပစ္စည်းပုံ ရွေးချယ်ပါ");
      return;
    }

    setItemLoading(true);
    setItemProgress(0);

    const formData = new FormData();
    formData.append("name", itemData.name);
    formData.append("description", itemData.description);
    formData.append("price", Number(itemData.price));
    formData.append("category", itemData.category);
    formData.append("image", itemImage);

    try {
      const response = await axios.post(
        buildEndpoint("/api/food/add"),
        formData,
        {
          headers: activeHeaders(),
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percent = Math.round(
                (progressEvent.loaded * 100) / progressEvent.total
              );
              setItemProgress(percent);
            }
          },
        }
      );

      if (response.data?.success) {
        toast.success(response.data.message || "ပစ္စည်းတင်ပြီးပါပြီ");
        setItemData({ name: "", description: "", price: "", category: "RAM" });
        setItemImage(false);
        e.target.reset();
        fetchUserListings();
      } else {
        toast.error(response.data?.message || "ပစ္စည်းတင်၍မရပါ");
      }
    } catch (error) {
      toast.error("ပစ္စည်းတင်ရာတွင် အမှားရှိနေပါသည်");
    } finally {
      setItemLoading(false);
      setItemProgress(0);
    }
  };

  const handleSoftwareSubmit = async (e) => {
    e.preventDefault();
    if (!softImage || !softwareFile) {
      toast.error("ပုံနှင့် Software ဖိုင် နှစ်မျိုးလုံး ရွေးချယ်ပါ");
      return;
    }

    setSoftLoading(true);
    setSoftProgress(0);

    const fileSizeInMB =
      (softwareFile.size / (1024 * 1024)).toFixed(2) + " MB";
    const formData = new FormData();
    formData.append("name", softData.name);
    formData.append("description", softData.description);
    formData.append("price", 0);
    formData.append("category", softData.category);
    formData.append("version", softData.version);
    formData.append("platform", softData.platform);
    formData.append("fileSize", fileSizeInMB);
    formData.append("image", softImage);
    formData.append("softwareFile", softwareFile);

    try {
      const response = await axios.post(
        buildEndpoint("/api/software/add"),
        formData,
        {
          headers: activeHeaders(),
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percent = Math.round(
                (progressEvent.loaded * 100) / progressEvent.total
              );
              setSoftProgress(percent);
            }
          },
        }
      );

      if (response.data?.success) {
        toast.success("Software အောင်မြင်စွာ တင်ပြီးပါပြီ");
        setSoftData({
          name: "",
          description: "",
          category: "Operating System",
          version: "",
          platform: "Windows",
        });
        setSoftImage(false);
        setSoftwareFile(false);
        e.target.reset();
        fetchUserListings();
      } else {
        toast.error(response.data?.message || "Software တင်၍မရပါ");
      }
    } catch (error) {
      toast.error("Software တင်ရာတွင် အမှားရှိနေပါသည်");
    } finally {
      setSoftLoading(false);
      setSoftProgress(0);
    }
  };

  const handleDeleteItem = async (id) => {
    if (!window.confirm("ဤပစ္စည်းကို အရောင်းစာရင်းမှ ဖျက်ရန် သေချာပါသလား?")) return;
    try {
      const res = await axios.post(
        buildEndpoint("/api/food/remove"),
        { id },
        { headers: activeHeaders() }
      );
      if (res.data?.success) {
        toast.success(res.data.message || "ပစ္စည်း ဖျက်ပြီးပါပြီ");
        fetchUserListings();
      }
    } catch (error) {
      toast.error("ဖျက်ရာတွင် အမှားရှိနေပါသည်");
    }
  };

  const handleDeleteSoftware = async (id) => {
    if (!window.confirm("ဤ Software ကို ဖျက်ရန် သေချာပါသလား?")) return;
    try {
      const res = await axios.post(
        buildEndpoint("/api/software/remove"),
        { id },
        { headers: activeHeaders() }
      );
      if (res.data?.success) {
        toast.success(res.data.message || "Software ဖျက်ပြီးပါပြီ");
        fetchUserListings();
      }
    } catch (error) {
      toast.error("ဖျက်ရာတွင် အမှားရှိနေပါသည်");
    }
  };

  const handleStatusChange = async (event, orderId) => {
    try {
      const response = await axios.post(
        buildEndpoint("/api/order/status"),
        { orderId, status: event.target.value },
        { headers: activeHeaders() }
      );
      if (response.data?.success) {
        toast.success("Order Status ပြောင်းလဲပြီးပါပြီ");
        fetchUserListings();
      }
    } catch (error) {
      toast.error("Status ပြောင်းရာတွင် အမှားရှိနေပါသည်");
    }
  };

  const handleSellerDeleteOrder = async (orderId) => {
    if (!window.confirm("ဤ Order မှတ်တမ်းကို ဖျက်ပစ်ရန် သေချာပါသလား?")) return;
    try {
      const res = await axios.post(
        buildEndpoint("/api/order/remove"),
        { orderId },
        { headers: activeHeaders() }
      );
      if (res.data?.success) {
        toast.success("Order မှတ်တမ်းကို ဖျက်ပြီးပါပြီ");
        setIncomingOrders((prev) => prev.filter((o) => o._id !== orderId));
      } else {
        toast.error(res.data?.message || "Order ဖျက်၍မရပါ");
      }
    } catch (err) {
      toast.error("Order ဖျက်၍မရပါ");
    }
  };

  const numericCoins = Number(coins ?? 0);
  const totalCoinMMK = numericCoins * COIN_TO_MMK_RATE;
  const reversedCoinLogs = Array.isArray(coinLogs)
    ? [...coinLogs].reverse()
    : [];

  return (
    <div className="profile-container">
      <div className="profile-header">
        <span className="profile-badge">● ACCOUNT & WALLET</span>
        <h2>My Profile</h2>
        <p>
          သင်၏ ကိုယ်ရေးအချက်အလက်များ၊ Coin လက်ကျန် (1 Coin = 1 MMK)၊
          ကွန်ပျူတာပစ္စည်းများနှင့် Software များကို ဤနေရာမှ စီမံနိုင်ပါသည်။
        </p>
      </div>

      {/* Coin Wallet & KPay Top-Up Banner */}
      <div className="coin-wallet-banner">
        <div className="coin-wallet-summary">
          <span className="coin-wallet-label">
            COIN BALANCE (1 COIN = 1 MMK)
          </span>
          <div className="coin-wallet-amount">
            <span className="coin-mmk-prefix">
              MMK {totalCoinMMK.toLocaleString()}
            </span>
            <span className="coin-sub-badge">
              {numericCoins.toLocaleString()} Coins
            </span>
          </div>
        </div>

        <div className="coin-wallet-actions">
          <button
            type="button"
            onClick={() => navigate("/buy-coins")}
            className="coin-buy-kpay-btn"
          >
            + Buy Coins (KPay)
          </button>
          <button
            type="button"
            onClick={() => navigate("/transfer")}
            className="coin-refresh-btn"
          >
            ⇄ Transfer
          </button>
          <button
            type="button"
            onClick={() => refreshCoins && refreshCoins(activeToken)}
            className="coin-refresh-btn"
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="profile-tabs">
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === "edit" ? "active" : ""}`}
          onClick={() => setActiveTab("edit")}
        >
          Edit Profile
        </button>
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === "item" ? "active" : ""}`}
          onClick={() => setActiveTab("item")}
        >
          Sell Computer & Accessories
        </button>
        <button
          type="button"
          className={`profile-tab-btn ${
            activeTab === "software" ? "active" : ""
          }`}
          onClick={() => setActiveTab("software")}
        >
          Upload Software
        </button>
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === "orders" ? "active" : ""}`}
          onClick={() => setActiveTab("orders")}
        >
          Customer Orders ({incomingOrders.length})
        </button>
      </div>

      {/* 1. EDIT PROFILE TAB */}
      {activeTab === "edit" && (
        <>
          <form onSubmit={handleProfileUpdate} className="profile-upload-card">
            <h3>Edit Personal Information</h3>

            <div className="file-box profile-avatar-box">
              <img
                src={
                  profileImage
                    ? URL.createObjectURL(profileImage)
                    : buildImageSrc(existingAvatar, "https://placehold.co/120")
                }
                alt="Profile Avatar"
                className="profile-avatar-img"
              />
              <label className="profile-avatar-label">
                Change Profile Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setProfileImage(e.target.files?.[0] || null)}
                  className="profile-avatar-input"
                />
              </label>
            </div>

            <div className="profile-row">
              <div className="profile-field-col">
                <label className="profile-field-label">
                  Full Name / Shop Name
                </label>
                <input
                  type="text"
                  value={userData.name}
                  onChange={(e) =>
                    setUserData({ ...userData, name: e.target.value })
                  }
                  placeholder="သင့်အမည် သို့မဟုတ် ဆိုင်အမည်"
                  className="profile-input"
                  required
                />
              </div>

              <div className="profile-field-col">
                <label className="profile-field-label">Gmail Address</label>
                <input
                  type="email"
                  value={userData.email}
                  onChange={(e) =>
                    setUserData({ ...userData, email: e.target.value })
                  }
                  placeholder="example@gmail.com"
                  className="profile-input"
                  required
                />
              </div>
            </div>

            <div className="profile-row">
              <div className="profile-field-col">
                <label className="profile-field-label">
                  Phone Number (ဆက်သွယ်ရန်ဖုန်း)
                </label>
                <input
                  type="tel"
                  value={userData.phone}
                  onChange={(e) =>
                    setUserData({ ...userData, phone: e.target.value })
                  }
                  placeholder="09xxxxxxxxx"
                  className="profile-input"
                />
              </div>

              <div className="profile-field-col">
                <label className="profile-field-label">
                  New Password (မပြောင်းလိုပါက အလွတ်ထားပါ)
                </label>
                <input
                  type="password"
                  value={userData.newPassword}
                  onChange={(e) =>
                    setUserData({ ...userData, newPassword: e.target.value })
                  }
                  placeholder="Password အသစ်ရိုက်ထည့်ပါ"
                  className="profile-input"
                />
              </div>
            </div>

            <div className="profile-field-block">
              <label className="profile-field-label">
                Address (မြို့နယ် / လိပ်စာ)
              </label>
              <input
                type="text"
                value={userData.address}
                onChange={(e) =>
                  setUserData({ ...userData, address: e.target.value })
                }
                placeholder="ဥပမာ - ချမ်းအေးသာစံမြို့နယ်၊ မန္တလေးမြို့"
                className="profile-input"
              />
            </div>

            <div className="profile-field-block">
              <label className="profile-field-label">Bio / About Me</label>
              <textarea
                value={userData.bio}
                onChange={(e) =>
                  setUserData({ ...userData, bio: e.target.value })
                }
                rows="3"
                placeholder="သင်ရောင်းချသော ပစ္စည်းများအကြောင်း သို့မဟုတ် ကိုယ်ရေးအကျဉ်း"
                className="profile-textarea"
              />
            </div>

            {profileLoading &&
              renderProgressBar(
                profileProgress,
                "Profile အချက်အလက်များ တင်နေပါသည်..."
              )}

            <button
              type="submit"
              disabled={profileLoading}
              className="profile-submit-btn"
            >
              {profileLoading
                ? `SAVING CHANGES (${profileProgress}%)...`
                : "SAVE PROFILE CHANGES"}
            </button>
          </form>

          {/* Coin Logs History */}
          <div className="my-softwares-section">
            <div className="coin-history-head">
              <h3>Coin Transaction History ({reversedCoinLogs.length})</h3>
              <button
                type="button"
                onClick={() => navigate("/buy-coins")}
                className="coin-inline-link-btn"
              >
                Top up via KPay →
              </button>
            </div>
            <div className="my-software-list">
              {reversedCoinLogs.length > 0 ? (
                reversedCoinLogs.map((log, idx) => {
                  const logCoins = Number(log.amount || 0);
                  const logMMK = logCoins * COIN_TO_MMK_RATE;
                  const formattedCoins =
                    logCoins >= 0 ? `+${logCoins}` : `${logCoins}`;
                  const formattedMMK =
                    logMMK >= 0
                      ? `+MMK ${logMMK.toLocaleString()}`
                      : `-MMK ${Math.abs(logMMK).toLocaleString()}`;

                  return (
                    <div
                      key={`${log.createdAt || "coin-log"}-${idx}`}
                      className="my-software-item"
                    >
                      <div>
                        <h4>
                          {log.note ||
                            log.reason ||
                            log.type ||
                            "Coin transaction"}
                        </h4>
                        {log.createdAt && (
                          <p className="empty-text coin-log-date">
                            {new Date(log.createdAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                      <div className="coin-log-right">
                        <span
                          className={`coin-delta-badge ${
                            logCoins >= 0 ? "positive" : "negative"
                          }`}
                        >
                          {formattedMMK}
                        </span>
                        <span className="coin-log-sub">
                          {formattedCoins} Coins
                        </span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="empty-text">Coin မှတ်တမ်း မရှိသေးပါ။</p>
              )}
            </div>
          </div>
        </>
      )}

      {/* 2. SELL ITEM TAB */}
      {activeTab === "item" && (
        <>
          <SellerDeliveryAndTaxSettings />

          <form onSubmit={handleItemSubmit} className="profile-upload-card">
            <h3>Add New Item For Sale</h3>

            <div className="file-box">
              <label>ပစ္စည်းဓာတ်ပုံ ရွေးချယ်ရန် (Product Image)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setItemImage(e.target.files?.[0] || false)}
                required
              />
              {itemImage && (
                <img
                  src={URL.createObjectURL(itemImage)}
                  alt="Preview"
                  className="image-preview"
                />
              )}
            </div>

            <input
              type="text"
              value={itemData.name}
              onChange={(e) =>
                setItemData({ ...itemData, name: e.target.value })
              }
              placeholder="ပစ္စည်းအမည် (ဥပမာ - Dell Latitude 7490 i7 / DDR4 8GB RAM)"
              className="profile-input"
              required
            />

            <textarea
              value={itemData.description}
              onChange={(e) =>
                setItemData({ ...itemData, description: e.target.value })
              }
              rows="4"
              placeholder="ပစ္စည်းအခြေအနေ၊ Spec နှင့် အာမခံအချက်အလက်များ ရေးပါ"
              className="profile-textarea"
              required
            />

            <div className="profile-row">
              <select
                value={itemData.category}
                onChange={(e) =>
                  setItemData({ ...itemData, category: e.target.value })
                }
                className="profile-select"
              >
                <option value="RAM">RAM</option>
                <option value="SSD">SSD</option>
                <option value="HDD">HDD</option>
                <option value="BATTERY">BATTERY</option>
                <option value="LCD DISPLAY">LCD DISPLAY</option>
                <option value="KEYBOARD">KEYBOARD</option>
                <option value="SPEAKER">SPEAKER</option>
                <option value="LAPTOP SECOND">LAPTOP SECOND</option>
                <option value="LAPTOP NEW">LAPTOP NEW</option>
                <option value="DESKTOP PC">DESKTOP PC</option>
                <option value="MONITOR">MONITOR</option>
                <option value="PRINTER">PRINTER</option>
                <option value="MOUSE">MOUSE</option>
                <option value="HEADSET">HEADSET</option>
                <option value="USB DRIVE">USB DRIVE</option>
                <option value="OTHER">OTHER</option>
              </select>

              <input
                type="number"
                value={itemData.price}
                onChange={(e) =>
                  setItemData({ ...itemData, price: e.target.value })
                }
                placeholder="ရောင်းဈေး (MMK)"
                min="1"
                className="profile-input"
                required
              />
            </div>

            {itemLoading &&
              renderProgressBar(
                itemProgress,
                "ပစ္စည်းပုံနှင့် အချက်အလက်များ တင်နေပါသည်..."
              )}

            <button
              type="submit"
              disabled={itemLoading}
              className="profile-submit-btn"
            >
              {itemLoading
                ? `POSTING ITEM (${itemProgress}%)...`
                : "POST ITEM FOR SALE"}
            </button>
          </form>

          <div className="my-softwares-section">
            <h3>My Listed Items ({myItems.length})</h3>
            <div className="my-software-list">
              {myItems.length > 0 ? (
                myItems.map((item) => (
                  <div key={item._id} className="my-software-item">
                    <div className="my-software-info">
                      <img
                        src={buildImageSrc(item.image, "https://placehold.co/80")}
                        alt={item.name}
                      />
                      <div>
                        <h4>{item.name}</h4>
                        <div className="my-software-meta">
                          <span className="meta-badge">{item.category}</span>
                          <span className="meta-badge">
                            MMK {Number(item.price || 0).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item._id)}
                      className="delete-btn"
                    >
                      Delete
                    </button>
                  </div>
                ))
              ) : (
                <p className="empty-text">
                  သင်တင်ရောင်းထားသော ပစ္စည်း မရှိသေးပါ။
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {/* 3. UPLOAD SOFTWARE TAB */}
      {activeTab === "software" && (
        <>
          <form onSubmit={handleSoftwareSubmit} className="profile-upload-card">
            <h3>Upload New Software</h3>

            <div className="file-upload-group">
              <div className="file-box">
                <label>Software Image / Logo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSoftImage(e.target.files?.[0] || false)}
                  required
                />
                {softImage && (
                  <img
                    src={URL.createObjectURL(softImage)}
                    alt="Preview"
                    className="image-preview"
                  />
                )}
              </div>

              <div className="file-box">
                <label>Software File (.exe, .zip, .apk, .rar)</label>
                <input
                  type="file"
                  accept=".exe,.zip,.rar,.apk,.dmg,.msi,.7z"
                  onChange={(e) =>
                    setSoftwareFile(e.target.files?.[0] || false)
                  }
                  required
                />
              </div>
            </div>

            <input
              type="text"
              value={softData.name}
              onChange={(e) =>
                setSoftData({ ...softData, name: e.target.value })
              }
              placeholder="Software အမည်"
              className="profile-input"
              required
            />

            <textarea
              value={softData.description}
              onChange={(e) =>
                setSoftData({ ...softData, description: e.target.value })
              }
              rows="4"
              placeholder="အကြောင်းအရာနှင့် စက်ပစ္စည်း လိုအပ်ချက်များ"
              className="profile-textarea"
              required
            />

            <div className="profile-row">
              <select
                value={softData.category}
                onChange={(e) =>
                  setSoftData({ ...softData, category: e.target.value })
                }
                className="profile-select"
              >
                <option value="Operating System">Operating System</option>
                <option value="Office & Productivity">
                  Office & Productivity
                </option>
                <option value="Graphic & Video Editing">
                  Graphic & Video Editing
                </option>
                <option value="Utility & Drivers">Utility & Drivers</option>
                <option value="Games">Games</option>
                <option value="Mobile Apps">Mobile Apps</option>
                <option value="Security & Antivirus">
                  Security & Antivirus
                </option>
                <option value="Programming & Development">
                  Programming & Development
                </option>
                <option value="BIOS">BIOS</option>
                <option value="BOARDVIEW">BOARDVIEW</option>
                <option value="SCHEMATIC">SCHEMATIC</option>
              </select>

              <select
                value={softData.platform}
                onChange={(e) =>
                  setSoftData({ ...softData, platform: e.target.value })
                }
                className="profile-select"
              >
                <option value="Windows">Windows</option>
                <option value="macOS">macOS</option>
                <option value="Android">Android</option>
                <option value="iOS">iOS</option>
              </select>
            </div>

            <input
              type="text"
              value={softData.version}
              onChange={(e) =>
                setSoftData({ ...softData, version: e.target.value })
              }
              placeholder="Version (ဥပမာ - v1.0)"
              className="profile-input"
              required
            />

            {softLoading &&
              renderProgressBar(
                softProgress,
                "Software ဖိုင် Upload တင်နေပါသည်..."
              )}

            <button
              type="submit"
              disabled={softLoading}
              className="profile-submit-btn"
            >
              {softLoading
                ? `UPLOADING (${softProgress}%)...`
                : "UPLOAD SOFTWARE"}
            </button>
          </form>

          <div className="my-softwares-section">
            <h3>My Uploaded Softwares ({mySoftwares.length})</h3>
            <div className="my-software-list">
              {mySoftwares.length > 0 ? (
                mySoftwares.map((item) => (
                  <div key={item._id} className="my-software-item">
                    <div className="my-software-info">
                      <img
                        src={buildImageSrc(item.image, "https://placehold.co/80")}
                        alt={item.name}
                      />
                      <div>
                        <h4>{item.name}</h4>
                        <div className="my-software-meta">
                          <span className="meta-badge">{item.platform}</span>
                          <span className="meta-badge">{item.version}</span>
                          <span className="meta-badge">Free</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSoftware(item._id)}
                      className="delete-btn"
                    >
                      Delete
                    </button>
                  </div>
                ))
              ) : (
                <p className="empty-text">
                  သင်တင်ထားသော Software မရှိသေးပါ။
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {/* 4. CUSTOMER ORDERS TAB */}
      {activeTab === "orders" && (
        <div className="profile-section-stack">
          <SellerDeliveryAndTaxSettings />
          <SellerCoinOrders />

          <div className="my-softwares-section">
            <h3>Incoming Customer Orders ({incomingOrders.length})</h3>
            <div className="my-software-list">
              {incomingOrders.length > 0 ? (
                incomingOrders.map((order) => {
                  const items = Array.isArray(order?.items) ? order.items : [];
                  return (
                    <div
                      key={order._id}
                      className="my-software-item profile-order-card"
                    >
                      <div className="profile-order-details">
                        <h4 className="profile-order-title">
                          {items
                            .map((i) => `${i.name} x ${i.quantity}`)
                            .join(", ")}
                        </h4>
                        <p className="profile-order-meta">
                          ဝယ်ယူသူ: {order.address?.firstName} | ဖုန်း:{" "}
                          {order.address?.phone}
                        </p>
                        <p className="profile-order-addr">
                          လိပ်စာ: {order.address?.street}
                        </p>
                        <div className="my-software-meta">
                          <span className="meta-badge">
                            စုစုပေါင်း: MMK{" "}
                            {Number(order.amount || 0).toLocaleString()}
                          </span>
                          {Number(order.deliveryFee || 0) > 0 && (
                            <span className="meta-badge">
                              Delivery: MMK{" "}
                              {Number(order.deliveryFee).toLocaleString()}
                            </span>
                          )}
                          {Number(order.taxCoins || 0) > 0 && (
                            <span className="meta-badge">
                              Admin Tax ({Number(order.taxPercent || 0)}%): -
                              {Number(order.taxCoins).toLocaleString()} Coins
                            </span>
                          )}
                          {order.sellerNetCoins !== undefined && (
                            <span className="meta-badge">
                              Seller Net:{" "}
                              {Number(order.sellerNetCoins).toLocaleString()}{" "}
                              Coins
                            </span>
                          )}
                          <span className="meta-badge">
                            {order.payment ? "Paid" : "Pending Payment"}
                          </span>
                        </div>
                      </div>

                      <div className="profile-order-actions">
                        <select
                          value={order.status || "Order Processing"}
                          onChange={(e) => handleStatusChange(e, order._id)}
                          className="profile-select profile-order-select"
                        >
                          <option value="Order Processing">
                            Order Processing
                          </option>
                          <option value="Out for delivery">
                            Out for delivery
                          </option>
                          <option value="Delivered">Delivered</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleSellerDeleteOrder(order._id)}
                          className="delete-btn"
                        >
                          Delete Order
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="empty-text">
                  သင်တင်ထားသော ပစ္စည်းကို ဝယ်ယူထားသည့် Order မရှိသေးပါ။
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;