import React, { useContext, useEffect, useState, useCallback } from "react";
import axios from "axios";
import { StoreContext } from "../../context/StoreContext";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import AdminCashoutRequests from "../../components/AdminCashoutRequests";
import SellerDeliveryAndTaxSettings from "../../components/SellerDeliveryAndTaxSettings";
import "./AdminDashboard.css";

const extractArrayFromResponse = (resData, keys = []) => {
  if (!resData) return [];
  if (Array.isArray(resData)) return resData;
  for (const key of keys) {
    if (Array.isArray(resData[key])) return resData[key];
  }
  if (resData.data && typeof resData.data === "object") {
    for (const key of ["data", ...keys]) {
      if (Array.isArray(resData.data[key])) return resData.data[key];
    }
  }
  return [];
};

const AdminDashboard = () => {
  const {
    url,
    token,
    role,
    food_list,
    fetchFoodList,
    software_list,
    fetchSoftwareList,
    refreshCoins,
  } = useContext(StoreContext) || {};
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("topups"); // topups | repairs | coins | users | orders | products | softwares | posts
  const [topupRequests, setTopupRequests] = useState([]);
  const [processingTopupId, setProcessingTopupId] = useState("");
  const [allUsers, setAllUsers] = useState([]);
  const [currentAdminId, setCurrentAdminId] = useState("");
  const [allOrders, setAllOrders] = useState([]);
  const [allPosts, setAllPosts] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Coin Grant State
  const [bulkCoinAmount, setBulkCoinAmount] = useState("100");
  const [bulkCoinNote, setBulkCoinNote] = useState("Admin Bulk Grant");
  const [grantingAllCoins, setGrantingAllCoins] = useState(false);

  const [selectedCoinUserId, setSelectedCoinUserId] = useState("");
  const [singleCoinAmount, setSingleCoinAmount] = useState("50");
  const [singleCoinNote, setSingleCoinNote] = useState("Admin Direct Grant");
  const [grantingSingleCoin, setGrantingSingleCoin] = useState(false);

  const [newRepair, setNewRepair] = useState({
    trackingCode: "",
    customerName: "",
    phone: "",
    deviceModel: "",
    issueDescription: "",
    estimatedCost: "",
    status: "မပြင်ရသေးပါ",
    technicianName: "",
    technicianPhone: "09-757779228",
    technicianNote: "",
  });

  useEffect(() => {
    const storedToken = token || localStorage.getItem("token");
    if (!storedToken) {
      toast.error("Admin အကောင့်ဖြင့်သာ ဝင်ရောက်နိုင်ပါသည်");
      navigate("/");
      return;
    }
    if (role && role !== "admin") {
      toast.error("Admin အကောင့်ဖြင့်သာ ဝင်ရောက်နိုင်ပါသည်");
      navigate("/");
    }
  }, [token, role, navigate]);

  const activeTokenHeader = useCallback(() => {
    const t = token || localStorage.getItem("token") || "";
    return t ? { token: t, Authorization: `Bearer ${t}` } : {};
  }, [token]);

  const fetchAdminDataQuiet = useCallback(async () => {
    const activeUrl = String(url ?? "").replace(/\/+$/, "");
    const headers = activeTokenHeader();

    try {
      const [topupRes, userAdminRes, orderGetRes] = await Promise.all([
        axios
          .get(`${activeUrl}/api/coin-topup/admin/list`, {
            headers,
            timeout: 8000,
          })
          .catch(() => null),
        axios
          .get(`${activeUrl}/api/user/admin/list`, {
            headers,
            timeout: 8000,
          })
          .catch(() => null),
        axios
          .get(`${activeUrl}/api/order/list`, {
            headers,
            timeout: 8000,
          })
          .catch(() => null),
      ]);

      const freshTopups = extractArrayFromResponse(topupRes?.data, [
        "data",
        "requests",
      ]);
      if (topupRes?.data?.success || freshTopups.length > 0) {
        setTopupRequests(freshTopups);
      }

      const freshUsers = extractArrayFromResponse(userAdminRes?.data, [
        "data",
        "users",
      ]);
      if (freshUsers.length > 0) {
        setAllUsers(freshUsers);
      }

      const freshOrders = extractArrayFromResponse(orderGetRes?.data, [
        "data",
        "orders",
      ]);
      if (freshOrders.length > 0) {
        setAllOrders(freshOrders);
      }
    } catch {
      // Ignore transient background poll errors
    }
  }, [url, activeTokenHeader]);

  const fetchAdminData = useCallback(async () => {
    const activeUrl = String(url ?? "").replace(/\/+$/, "");
    const headers = activeTokenHeader();

    setLoading(true);
    try {
      const [
        topupRes,
        userAdminRes,
        chatUserRes,
        orderGetRes,
        postRes,
        repairRes,
      ] = await Promise.all([
        axios
          .get(`${activeUrl}/api/coin-topup/admin/list`, {
            headers,
            timeout: 8000,
          })
          .catch(() => null),
        axios
          .get(`${activeUrl}/api/user/admin/list`, { headers, timeout: 8000 })
          .catch(() => null),
        axios
          .get(`${activeUrl}/api/chat/users`, { headers, timeout: 8000 })
          .catch(() => null),
        axios
          .get(`${activeUrl}/api/order/list`, { headers, timeout: 8000 })
          .catch(() => null),
        axios
          .get(`${activeUrl}/api/post/list`, { headers, timeout: 8000 })
          .catch(() => null),
        axios
          .get(`${activeUrl}/api/repair/list`, { headers, timeout: 8000 })
          .catch(() => null),
      ]);

      let resolvedOrders = extractArrayFromResponse(orderGetRes?.data, [
        "data",
        "orders",
      ]);
      if (resolvedOrders.length === 0) {
        const orderPostRes = await axios
          .post(`${activeUrl}/api/order/list`, {}, { headers, timeout: 8000 })
          .catch(() => null);
        resolvedOrders = extractArrayFromResponse(orderPostRes?.data, [
          "data",
          "orders",
        ]);
      }

      const usersFromAdmin = extractArrayFromResponse(userAdminRes?.data, [
        "data",
        "users",
      ]);
      const usersFromChat = extractArrayFromResponse(chatUserRes?.data, [
        "allUsers",
        "users",
        "data",
      ]);

      const resolvedUsers =
        usersFromAdmin.length > 0 ? usersFromAdmin : usersFromChat;

      setTopupRequests(
        extractArrayFromResponse(topupRes?.data, ["data", "requests"])
      );
      setAllUsers(resolvedUsers);
      if (resolvedUsers.length > 0) {
        setSelectedCoinUserId((prev) => prev || resolvedUsers[0]._id);
      }

      setCurrentAdminId(
        userAdminRes?.data?.currentAdminId || chatUserRes?.data?.myId || ""
      );

      setAllOrders(resolvedOrders);
      setAllPosts(extractArrayFromResponse(postRes?.data, ["data", "posts"]));
      setRepairs(
        extractArrayFromResponse(repairRes?.data, ["data", "repairs"])
      );

      if (typeof fetchFoodList === "function") {
        await fetchFoodList();
      }
      if (typeof fetchSoftwareList === "function") {
        await fetchSoftwareList();
      }
      if (typeof refreshCoins === "function") {
        await refreshCoins(token);
      }
    } catch (err) {
      console.error("Admin fetch error:", err);
      toast.error("Dashboard data ဆွဲယူရာတွင် အမှားရှိပါသည်");
    } finally {
      setLoading(false);
    }
  }, [
    url,
    token,
    activeTokenHeader,
    fetchFoodList,
    fetchSoftwareList,
    refreshCoins,
  ]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  // Automatic live updates every 3 seconds + immediate sync on tab focus
  useEffect(() => {
    const interval = setInterval(() => {
      fetchAdminDataQuiet();
    }, 3000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        fetchAdminDataQuiet();
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [fetchAdminDataQuiet]);

  const handleTopupDecision = async (requestId, decision) => {
    const activeUrl = String(url ?? "").replace(/\/+$/, "");
    const actionPath = decision === "approve" ? "approve" : "reject";

    if (
      decision === "reject" &&
      !window.confirm(
        "ဤ Coin Top-Up Request ကို ငြင်းပယ်ရန် သေချာပါသလား?"
      )
    ) {
      return;
    }

    setProcessingTopupId(requestId);
    try {
      const res = await axios.post(
        `${activeUrl}/api/coin-topup/admin/${actionPath}`,
        { requestId },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success(
          res.data.message ||
            (decision === "approve"
              ? "Top-Up ကို အတည်ပြုပြီး Coin ထည့်ပေးပြီးပါပြီ"
              : "Top-Up Request ကို ငြင်းပယ်ပြီးပါပြီ")
        );
        await fetchAdminDataQuiet();
        if (typeof refreshCoins === "function") {
          await refreshCoins(token);
        }
      } else {
        toast.error(res.data?.message || "လုပ်ဆောင်၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          "Server နှင့် ချိတ်ဆက်ရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setProcessingTopupId("");
    }
  };

  const handleGrantCoinsToAll = async (e) => {
    e.preventDefault();
    const amount = Number(bulkCoinAmount);
    if (!Number.isInteger(amount) || amount <= 0) {
      toast.warning("ထည့်ပေးမည့် Coin ပမာဏကို ၁ မှ စသော ဂဏန်းထည့်ပါ");
      return;
    }
    if (
      !window.confirm(
        `User အားလုံးကို Coin ${amount} ခု ပေးအပ်ရန် သေချာပါသလား?`
      )
    ) {
      return;
    }

    const activeUrl = String(url ?? "").replace(/\/+$/, "");
    setGrantingAllCoins(true);
    try {
      const res = await axios.post(
        `${activeUrl}/api/admin/coins/grant-all`,
        { amount, note: bulkCoinNote },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success(
          res.data.message || `User အားလုံးသို့ Coin ${amount} ခု ပေးပြီးပါပြီ`
        );
        await fetchAdminDataQuiet();
      } else {
        toast.error(res.data?.message || "Coin ပေး၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Coin ပေးရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setGrantingAllCoins(false);
    }
  };

  const handleGrantCoinsToSingleUser = async (e) => {
    e.preventDefault();
    const amount = Number(singleCoinAmount);
    if (!selectedCoinUserId) {
      toast.warning("Coin ပေးမည့် User ကို ရွေးချယ်ပါ");
      return;
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      toast.warning("ထည့်ပေးမည့် Coin ပမာဏကို ၁ မှ စသော ဂဏန်းထည့်ပါ");
      return;
    }

    const activeUrl = String(url ?? "").replace(/\/+$/, "");
    setGrantingSingleCoin(true);
    try {
      const res = await axios.post(
        `${activeUrl}/api/admin/coins/grant-user`,
        {
          targetUserId: selectedCoinUserId,
          amount,
          note: singleCoinNote,
        },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success(res.data.message || `Coin ${amount} ခု ထည့်ပေးပြီးပါပြီ`);
        await fetchAdminDataQuiet();
      } else {
        toast.error(res.data?.message || "Coin ထည့်၍မရပါ");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Coin ထည့်ရာတွင် အမှားရှိနေပါသည်"
      );
    } finally {
      setGrantingSingleCoin(false);
    }
  };

  const handleAddRepair = async (e) => {
    e.preventDefault();
    if (
      !newRepair.trackingCode.trim() ||
      !newRepair.customerName.trim() ||
      !newRepair.deviceModel.trim()
    ) {
      toast.warning(
        "Code နံပါတ်၊ Customer အမည်နှင့် စက်အမျိုးအစား ထည့်သွင်းပါ"
      );
      return;
    }
    try {
      const res = await axios.post(`${url}/api/repair/add`, newRepair, {
        headers: activeTokenHeader(),
      });
      if (res.data?.success) {
        toast.success(res.data.message || "စာရင်းသွင်းပြီးပါပြီ");
        setNewRepair({
          trackingCode: "",
          customerName: "",
          phone: "",
          deviceModel: "",
          issueDescription: "",
          estimatedCost: "",
          status: "မပြင်ရသေးပါ",
          technicianName: "",
          technicianPhone: "09-757779228",
          technicianNote: "",
        });
        fetchAdminData();
      } else {
        toast.error(res.data?.message || "စာရင်းသွင်း၍မရပါ");
      }
    } catch {
      toast.error("စာရင်းသွင်း၍မရပါ");
    }
  };

  const handleUpdateRepairStatus = async (id, newStatus) => {
    try {
      const res = await axios.post(
        `${url}/api/repair/update`,
        { id, status: newStatus },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success(`အခြေအနေကို "${newStatus}" သို့ ပြောင်းပြီးပါပြီ`);
        setRepairs((prev) =>
          (Array.isArray(prev) ? prev : []).map((r) =>
            r._id === id ? { ...r, status: newStatus } : r
          )
        );
      }
    } catch {
      toast.error("Status ပြောင်း၍မရပါ");
    }
  };

  const handleDeleteRepair = async (id) => {
    if (!window.confirm("ဤစက်ပြင်မှတ်တမ်းကို ဖျက်ရန် သေချာပါသလား?")) return;
    try {
      const res = await axios.post(
        `${url}/api/repair/delete`,
        { id },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success("စက်ပြင်မှတ်တမ်း ဖျက်ပြီးပါပြီ");
        setRepairs((prev) =>
          (Array.isArray(prev) ? prev : []).filter((r) => r._id !== id)
        );
      }
    } catch {
      toast.error("ဖျက်၍မရပါ");
    }
  };

  const handleToggleUserRole = async (userObj) => {
    const targetRole = userObj.role === "admin" ? "user" : "admin";
    const confirmMsg =
      targetRole === "admin"
        ? `"${userObj.name}" ကို Admin ရာထူး ပေးအပ်ရန် သေချာပါသလား?`
        : `"${userObj.name}" ထံမှ Admin ရာထူး ပြန်ရုပ်သိမ်းရန် သေချာပါသလား?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await axios.post(
        `${url}/api/user/admin/role`,
        { targetUserId: userObj._id, newRole: targetRole },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success(res.data.message);
        setAllUsers((prev) =>
          (Array.isArray(prev) ? prev : []).map((u) =>
            u._id === userObj._id ? { ...u, role: targetRole } : u
          )
        );
      } else {
        toast.error(res.data?.message || "Admin ရာထူး ပြောင်း၍မရပါ");
      }
    } catch {
      toast.error("Role ပြောင်းရာတွင် အမှားရှိနေပါသည်");
    }
  };

  const handleDeleteUser = async (userObj) => {
    if (
      !window.confirm(
        `သတိပြုရန်: "${userObj.name}" (${userObj.email}) အကောင့်ကို အပြီးတိုင် ဖျက်ပစ်မှာ သေချာပါသလား?`
      )
    )
      return;

    try {
      const res = await axios.post(
        `${url}/api/user/admin/delete`,
        { targetUserId: userObj._id },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success(res.data.message);
        setAllUsers((prev) =>
          (Array.isArray(prev) ? prev : []).filter((u) => u._id !== userObj._id)
        );
      } else {
        toast.error(res.data?.message || "Account ဖျက်၍မရပါ");
      }
    } catch {
      toast.error("Account ဖျက်ရာတွင် အမှားရှိနေပါသည်");
    }
  };

  const handleOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await axios.post(
        `${url}/api/order/status`,
        { orderId, status: newStatus },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success(`Order Status ကို "${newStatus}" သို့ ပြောင်းပြီးပါပြီ`);
        fetchAdminDataQuiet();
      }
    } catch {
      toast.error("Status ပြောင်းရာတွင် အမှားရှိနေပါသည်");
    }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm("ဤ Order ကို အပြီးတိုင် ဖျက်ပစ်ရန် သေချာပါသလား?"))
      return;
    try {
      const res = await axios.post(
        `${url}/api/order/remove`,
        { orderId },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success(res.data.message);
        setAllOrders((prev) =>
          (Array.isArray(prev) ? prev : []).filter((o) => o._id !== orderId)
        );
      } else {
        toast.error(res.data?.message || "Order ဖျက်၍မရပါ");
      }
    } catch {
      toast.error("Order ဖျက်၍မရပါ");
    }
  };

  const handleRemoveProduct = async (id) => {
    if (!window.confirm("ဤ Product ကို ဖျက်ရန် သေချာပါသလား?")) return;
    try {
      const res = await axios.post(
        `${url}/api/food/remove`,
        { id },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success("Product ဖျက်ပြီးပါပြီ");
        if (typeof fetchFoodList === "function") await fetchFoodList();
      }
    } catch {
      toast.error("Product ဖျက်၍မရပါ");
    }
  };

  const handleRemoveSoftware = async (id) => {
    if (!window.confirm("ဤ Software ကို ဖျက်ရန် သေချာပါသလား?")) return;
    try {
      const res = await axios.post(
        `${url}/api/software/remove`,
        { id },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success("Software ဖျက်ပြီးပါပြီ");
        if (typeof fetchSoftwareList === "function")
          await fetchSoftwareList();
      }
    } catch {
      toast.error("Software ဖျက်၍မရပါ");
    }
  };

  const handleRemovePost = async (postId) => {
    if (!window.confirm("ဤ Post ကို ဖျက်ရန် သေချာပါသလား?")) return;
    try {
      const res = await axios.post(
        `${url}/api/post/delete`,
        { postId, userId: currentAdminId, role: "admin", isAdmin: true },
        { headers: activeTokenHeader() }
      );
      if (res.data?.success) {
        toast.success("Post ဖျက်ပြီးပါပြီ");
        setAllPosts((prev) =>
          (Array.isArray(prev) ? prev : []).filter((p) => p._id !== postId)
        );
      } else {
        toast.error(res.data?.message || "Post ဖျက်၍မရပါ");
      }
    } catch {
      toast.error("Post ဖျက်ရာတွင် အမှားရှိပါသည်");
    }
  };

  const safeTopups = Array.isArray(topupRequests) ? topupRequests : [];
  const pendingTopupsCount = safeTopups.filter(
    (t) => (t?.status || "pending") === "pending"
  ).length;
  const safeRepairs = Array.isArray(repairs) ? repairs : [];
  const safeUsers = Array.isArray(allUsers) ? allUsers : [];
  const safeOrders = Array.isArray(allOrders) ? allOrders : [];
  const safePosts = Array.isArray(allPosts) ? allPosts : [];
  const safeFoodList = Array.isArray(food_list) ? food_list : [];
  const safeSoftwareList = Array.isArray(software_list) ? software_list : [];

  const totalRevenue = safeOrders.reduce(
    (sum, o) => sum + Number(o?.amount || 0),
    0
  );
  const totalCoinsInCirculation = safeUsers.reduce(
    (sum, u) => sum + Number(u?.coins || 0),
    0
  );

  return (
    <div className="admin-dashboard-container">
      <div className="admin-header-bar">
        <div>
          <span className="admin-badge">● LIVE AUTO-SYNC ENABLED (3S)</span>
          <h1>IBRIDGE Admin Dashboard</h1>
        </div>
        <button
          type="button"
          onClick={fetchAdminData}
          className="admin-refresh-btn"
        >
          ↻ Sync Data
        </button>
      </div>

      {/* Overview Stats Cards */}
      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <span className="stat-label">PENDING TOP-UP REQUESTS</span>
          <h2 className="stat-value gold">{pendingTopupsCount}</h2>
        </div>
        <div className="admin-stat-card">
          <span className="stat-label">TOTAL USERS</span>
          <h2 className="stat-value">{safeUsers.length}</h2>
        </div>
        <div className="admin-stat-card">
          <span className="stat-label">TOTAL COINS (1 COIN = 1 MMK)</span>
          <h2 className="stat-value gold">
            MMK {totalCoinsInCirculation.toLocaleString()} (
            {totalCoinsInCirculation.toLocaleString()} Coins)
          </h2>
        </div>
        <div className="admin-stat-card">
          <span className="stat-label">TOTAL REVENUE</span>
          <h2 className="stat-value gold">
            MMK {totalRevenue.toLocaleString()}
          </h2>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="admin-tabs-row">
        <button
          type="button"
          className={`admin-tab ${activeTab === "topups" ? "active" : ""}`}
          onClick={() => setActiveTab("topups")}
        >
          Top-Up Requests ({pendingTopupsCount} Pending / {safeTopups.length})
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === "repairs" ? "active" : ""}`}
          onClick={() => setActiveTab("repairs")}
        >
          🔧 Repairs ({safeRepairs.length})
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === "coins" ? "active" : ""}`}
          onClick={() => setActiveTab("coins")}
        >
          🪙 Coins & Cash-Outs ({totalCoinsInCirculation.toLocaleString()})
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === "users" ? "active" : ""}`}
          onClick={() => setActiveTab("users")}
        >
          👥 Users ({safeUsers.length})
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === "orders" ? "active" : ""}`}
          onClick={() => setActiveTab("orders")}
        >
          📦 Orders ({safeOrders.length})
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === "products" ? "active" : ""}`}
          onClick={() => setActiveTab("products")}
        >
          💻 Products ({safeFoodList.length})
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === "softwares" ? "active" : ""}`}
          onClick={() => setActiveTab("softwares")}
        >
          💿 Softwares ({safeSoftwareList.length})
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === "posts" ? "active" : ""}`}
          onClick={() => setActiveTab("posts")}
        >
          📰 Newsfeed ({safePosts.length})
        </button>
      </div>

      {/* TAB: KPAY / WAVE TOP-UP REQUESTS */}
      {activeTab === "topups" && (
        <div className="admin-list-box">
          {loading ? (
            <p className="admin-empty">Loading top-up requests...</p>
          ) : safeTopups.length === 0 ? (
            <p className="admin-empty">Coin Top-Up Request မရှိသေးပါ။</p>
          ) : (
            safeTopups.map((reqItem) => {
              const status = reqItem.status || "pending";
              const channel = String(
                reqItem.paymentMethod || reqItem.provider || "kpay"
              ).toUpperCase();
              const coinsAmt = Number(reqItem.coinsAmount || 0);
              const mmkAmt =
                reqItem.amountMMK !== undefined && reqItem.amountMMK !== null
                  ? Number(reqItem.amountMMK)
                  : coinsAmt;
              const isBusy = processingTopupId === reqItem._id;

              return (
                <div key={reqItem._id} className="admin-row-card">
                  <div className="admin-row-media">
                    {reqItem.screenshot ? (
                      <a
                        href={`${url}/images/${reqItem.screenshot}`}
                        target="_blank"
                        rel="noreferrer"
                        title="View Payment Screenshot"
                      >
                        <img
                          src={`${url}/images/${reqItem.screenshot}`}
                          alt="Payment Slip"
                        />
                      </a>
                    ) : null}

                    <div>
                      <h4
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                        }}
                      >
                        <span style={{ color: "#38bdf8" }}>[{channel}]</span>
                        <span style={{ color: "#fbbf24" }}>
                          MMK {mmkAmt.toLocaleString()} (
                          {coinsAmt.toLocaleString()} Coins)
                        </span>
                        <span>
                          — {reqItem.userName || reqItem.userEmail || "User"}
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            padding: "2px 8px",
                            borderRadius: "999px",
                            background:
                              status === "approved"
                                ? "rgba(52, 211, 153, 0.16)"
                                : status === "rejected"
                                ? "rgba(248, 113, 113, 0.16)"
                                : "rgba(251, 191, 36, 0.16)",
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
                      </h4>
                      <p className="admin-sub-text">
                        {channel} Phone: {reqItem.senderPhone} • Txn Ref:{" "}
                        {reqItem.transactionRef}
                        {reqItem.referenceCode
                          ? ` • Note Code: ${reqItem.referenceCode}`
                          : ""}
                      </p>
                      {reqItem.note && (
                        <p className="admin-sub-text">မှတ်ချက်: {reqItem.note}</p>
                      )}
                    </div>
                  </div>

                  {status === "pending" ? (
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleTopupDecision(reqItem._id, "approve")
                        }
                        style={{
                          padding: "8px 14px",
                          borderRadius: "8px",
                          border: "none",
                          background: "#34d399",
                          color: "#09090b",
                          fontWeight: "800",
                          cursor: "pointer",
                        }}
                      >
                        {isBusy ? "..." : "✓ Approve"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handleTopupDecision(reqItem._id, "reject")
                        }
                        className="admin-del-btn"
                      >
                        ✕ Reject
                      </button>
                    </div>
                  ) : (
                    <span className="admin-sub-text">
                      {status === "approved" ? "Approved & Credited" : "Rejected"}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: COIN MANAGEMENT, TAX & CASH-OUTS */}
      {activeTab === "coins" && (
        <div className="admin-list-box">
          <SellerDeliveryAndTaxSettings />

          <AdminCashoutRequests onActionComplete={fetchAdminDataQuiet} />

          <form
            onSubmit={handleGrantCoinsToAll}
            className="admin-row-card"
            style={{
              flexDirection: "column",
              alignItems: "stretch",
              gap: "12px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "16px", color: "#fbbf24" }}>
              🪙 User အားလုံးသို့ Coin ပေးအပ်ရန် (Grant to All Users)
            </h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "10px",
              }}
            >
              <input
                type="number"
                min="1"
                step="1"
                placeholder="Coin ပမာဏ (ဥပမာ - 100)"
                value={bulkCoinAmount}
                onChange={(e) => setBulkCoinAmount(e.target.value)}
                className="admin-status-select"
                required
              />
              <input
                type="text"
                placeholder="မှတ်ချက် (ဥပမာ - Event Bonus)"
                value={bulkCoinNote}
                onChange={(e) => setBulkCoinNote(e.target.value)}
                className="admin-status-select"
              />
            </div>
            <button
              type="submit"
              disabled={grantingAllCoins}
              style={{
                padding: "11px",
                borderRadius: "10px",
                border: "none",
                background: "#fbbf24",
                color: "#09090b",
                fontWeight: "800",
                cursor: "pointer",
              }}
            >
              {grantingAllCoins ? "ပေးနေပါသည်..." : "🪙 Send Coins to All Users"}
            </button>
          </form>

          <form
            onSubmit={handleGrantCoinsToSingleUser}
            className="admin-row-card"
            style={{
              flexDirection: "column",
              alignItems: "stretch",
              gap: "12px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "16px", color: "#34d399" }}>
              👤 သတ်မှတ်ထားသော User တစ်ဦးချင်းသို့ Coin ပေးရန်
            </h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "10px",
              }}
            >
              <select
                value={selectedCoinUserId}
                onChange={(e) => setSelectedCoinUserId(e.target.value)}
                className="admin-status-select"
              >
                {safeUsers.length === 0 ? (
                  <option value="">User မရှိပါ</option>
                ) : (
                  safeUsers.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.email}) — MMK{" "}
                      {Number(u.coins ?? 0).toLocaleString()} (
                      {Number(u.coins ?? 0)} Coins)
                    </option>
                  ))
                )}
              </select>
              <input
                type="number"
                min="1"
                step="1"
                placeholder="Coin ပမာဏ (ဥပမာ - 50)"
                value={singleCoinAmount}
                onChange={(e) => setSingleCoinAmount(e.target.value)}
                className="admin-status-select"
                required
              />
              <input
                type="text"
                placeholder="မှတ်ချက်"
                value={singleCoinNote}
                onChange={(e) => setSingleCoinNote(e.target.value)}
                className="admin-status-select"
              />
            </div>
            <button
              type="submit"
              disabled={grantingSingleCoin || safeUsers.length === 0}
              style={{
                padding: "11px",
                borderRadius: "10px",
                border: "none",
                background: "#34d399",
                color: "#09090b",
                fontWeight: "800",
                cursor: "pointer",
              }}
            >
              {grantingSingleCoin
                ? "ထည့်နေပါသည်..."
                : "✓ Grant Coins to Selected User"}
            </button>
          </form>

          {safeUsers.map((u) => (
            <div key={u._id} className="admin-row-card">
              <div className="admin-row-info">
                <h4>{u.name}</h4>
                <p className="admin-sub-text">
                  ✉️ {u.email} • Role: {u.role || "user"}
                </p>
              </div>
              <div
                style={{
                  fontWeight: "800",
                  color: "#fbbf24",
                  fontSize: "15px",
                }}
              >
                MMK {Number(u.coins ?? 0).toLocaleString()} (
                {Number(u.coins ?? 0).toLocaleString()} Coins)
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: REPAIR CODES MANAGEMENT */}
      {activeTab === "repairs" && (
        <div className="admin-list-box">
          <form
            onSubmit={handleAddRepair}
            className="admin-row-card"
            style={{
              flexDirection: "column",
              alignItems: "stretch",
              gap: "12px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "16px", color: "#34d399" }}>
              + စက်ပြင် Code အသစ် မှတ်တမ်းတင်ရန်
            </h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "10px",
              }}
            >
              <input
                type="text"
                placeholder="Code နံပါတ် (ဥပမာ - IBR-101)"
                value={newRepair.trackingCode}
                onChange={(e) =>
                  setNewRepair({ ...newRepair, trackingCode: e.target.value })
                }
                className="admin-status-select"
                required
              />
              <input
                type="text"
                placeholder="Customer အမည်"
                value={newRepair.customerName}
                onChange={(e) =>
                  setNewRepair({ ...newRepair, customerName: e.target.value })
                }
                className="admin-status-select"
                required
              />
              <input
                type="text"
                placeholder="စက်အမျိုးအစား (ဥပမာ - Dell XPS 13)"
                value={newRepair.deviceModel}
                onChange={(e) =>
                  setNewRepair({ ...newRepair, deviceModel: e.target.value })
                }
                className="admin-status-select"
                required
              />
              <input
                type="text"
                placeholder="ပြဿနာ (ဥပမာ - No Power)"
                value={newRepair.issueDescription}
                onChange={(e) =>
                  setNewRepair({
                    ...newRepair,
                    issueDescription: e.target.value,
                  })
                }
                className="admin-status-select"
              />
              <input
                type="text"
                placeholder="ခန့်မှန်းကျသင့်ငွေ (ဥပမာ - 45,000 MMK)"
                value={newRepair.estimatedCost}
                onChange={(e) =>
                  setNewRepair({ ...newRepair, estimatedCost: e.target.value })
                }
                className="admin-status-select"
              />
              <input
                type="text"
                placeholder="Service ဆရာ အမည်"
                value={newRepair.technicianName}
                onChange={(e) =>
                  setNewRepair({ ...newRepair, technicianName: e.target.value })
                }
                className="admin-status-select"
              />
              <input
                type="text"
                placeholder="Service ဆရာ ဖုန်း (09-...)"
                value={newRepair.technicianPhone}
                onChange={(e) =>
                  setNewRepair({ ...newRepair, technicianPhone: e.target.value })
                }
                className="admin-status-select"
              />
              <select
                value={newRepair.status}
                onChange={(e) =>
                  setNewRepair({ ...newRepair, status: e.target.value })
                }
                className="admin-status-select"
              >
                <option value="မပြင်ရသေးပါ">မပြင်ရသေးပါ</option>
                <option value="ပြင်ဆင်နေဆဲ">ပြင်ဆင်နေဆဲ</option>
                <option value="ပြင်ဆင်ပြီးပါပြီ">ပြင်ဆင်ပြီးပါပြီ</option>
              </select>
            </div>

            <input
              type="text"
              placeholder="Service ဆရာ၏ မှတ်ချက် (Optional - ဥပမာ - IC လဲရန် လိုအပ်ပါသည်)"
              value={newRepair.technicianNote}
              onChange={(e) =>
                setNewRepair({ ...newRepair, technicianNote: e.target.value })
              }
              className="admin-status-select"
            />

            <button
              type="submit"
              style={{
                padding: "11px",
                borderRadius: "10px",
                border: "none",
                background: "#34d399",
                color: "#09090b",
                fontWeight: "800",
                cursor: "pointer",
              }}
            >
              ✓ စက်ပြင် Code သိမ်းဆည်းမည်
            </button>
          </form>

          {loading ? (
            <p className="admin-empty">Loading repairs...</p>
          ) : safeRepairs.length === 0 ? (
            <p className="admin-empty">စက်ပြင်မှတ်တမ်း မရှိသေးပါ။</p>
          ) : (
            safeRepairs.map((r) => (
              <div key={r._id} className="admin-row-card">
                <div className="admin-row-info">
                  <h4>
                    <span style={{ color: "#34d399" }}>[{r.trackingCode}]</span>{" "}
                    {r.deviceModel} — {r.customerName}
                  </h4>
                  <p className="admin-sub-text">
                    ပြဿနာ: {r.issueDescription || "N/A"} • ကျသင့်ငွေ:{" "}
                    {r.estimatedCost} • ဆရာ: {r.technicianName} (
                    {r.technicianPhone})
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <select
                    value={r.status}
                    onChange={(e) =>
                      handleUpdateRepairStatus(r._id, e.target.value)
                    }
                    className="admin-status-select"
                  >
                    <option value="မပြင်ရသေးပါ">🔴 မပြင်ရသေးပါ</option>
                    <option value="ပြင်ဆင်နေဆဲ">🟡 ပြင်ဆင်နေဆဲ</option>
                    <option value="ပြင်ဆင်ပြီးပါပြီ">🟢 ပြင်ဆင်ပြီးပါပြီ</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDeleteRepair(r._id)}
                    className="admin-del-btn"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: USERS MANAGEMENT */}
      {activeTab === "users" && (
        <div className="admin-list-box">
          {loading ? (
            <p className="admin-empty">Loading users...</p>
          ) : safeUsers.length === 0 ? (
            <p className="admin-empty">User Account မရှိသေးပါ။</p>
          ) : (
            safeUsers.map((u) => {
              const isMe = String(u._id) === String(currentAdminId);
              const isAdmin = u.role === "admin";
              return (
                <div key={u._id} className="admin-row-card">
                  <div className="admin-row-media">
                    {u.avatar ? (
                      <img src={`${url}/images/${u.avatar}`} alt={u.name} />
                    ) : (
                      <div
                        style={{
                          width: "52px",
                          height: "52px",
                          borderRadius: "10px",
                          background: "#27272a",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: "800",
                          fontSize: "18px",
                          color: "#ffffff",
                          flexShrink: 0,
                        }}
                      >
                        {u.name?.charAt(0).toUpperCase() || "U"}
                      </div>
                    )}
                    <div>
                      <h4
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                        }}
                      >
                        <span>{u.name}</span>
                        {isAdmin ? (
                          <span
                            style={{
                              fontSize: "11px",
                              padding: "2px 8px",
                              borderRadius: "999px",
                              background: "rgba(52, 211, 153, 0.16)",
                              color: "#34d399",
                              border: "1px solid rgba(52, 211, 153, 0.4)",
                            }}
                          >
                            ADMIN
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: "11px",
                              padding: "2px 8px",
                              borderRadius: "999px",
                              background: "rgba(255, 255, 255, 0.08)",
                              color: "#a1a1aa",
                            }}
                          >
                            USER
                          </span>
                        )}
                        {isMe && (
                          <span style={{ fontSize: "11px", color: "#fbbf24" }}>
                            (You)
                          </span>
                        )}
                      </h4>
                      <p className="admin-sub-text">
                        ✉️ {u.email}
                        {u.phone ? ` • 📞 ${u.phone}` : ""} • MMK{" "}
                        {Number(u.coins ?? 0).toLocaleString()} (
                        {Number(u.coins ?? 0).toLocaleString()} Coins)
                      </p>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={isMe}
                      onClick={() => handleToggleUserRole(u)}
                      className="admin-role-btn"
                    >
                      {isAdmin ? "Revoke Admin" : "Make Admin"}
                    </button>
                    <button
                      type="button"
                      disabled={isMe}
                      onClick={() => handleDeleteUser(u)}
                      className="admin-del-btn"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: ORDERS MANAGEMENT & TAX SETTINGS */}
      {activeTab === "orders" && (
        <div className="admin-list-box">
          <SellerDeliveryAndTaxSettings />

          {loading ? (
            <p className="admin-empty">Loading orders...</p>
          ) : safeOrders.length === 0 ? (
            <p className="admin-empty">Order မရှိသေးပါ။</p>
          ) : (
            safeOrders.map((order) => {
              const items = Array.isArray(order?.items) ? order.items : [];
              return (
                <div key={order._id} className="admin-row-card">
                  <div className="admin-row-info">
                    <h4>
                      {items.map((i) => `${i.name} x ${i.quantity}`).join(", ") ||
                        `Order #${order._id}`}
                    </h4>
                    <p className="admin-sub-text">
                      ဝယ်ယူသူ: {order.address?.firstName}{" "}
                      {order.address?.lastName} • ဖုန်း: {order.address?.phone}{" "}
                      • လိပ်စာ: {order.address?.street}
                    </p>
                    <p className="admin-sub-text" style={{ color: "#fbbf24" }}>
                      MMK {Number(order.amount || 0).toLocaleString()} •{" "}
                      {order.payment ? "Paid" : "Pending Payment"}
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <select
                      value={order.status || "Order Processing"}
                      onChange={(e) =>
                        handleOrderStatus(order._id, e.target.value)
                      }
                      className="admin-status-select"
                    >
                      <option value="Order Processing">Order Processing</option>
                      <option value="Out for delivery">Out for delivery</option>
                      <option value="Delivered">Delivered</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDeleteOrder(order._id)}
                      className="admin-del-btn"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: PRODUCTS MANAGEMENT */}
      {activeTab === "products" && (
        <div className="admin-list-box">
          {safeFoodList.length === 0 ? (
            <p className="admin-empty">Product မရှိသေးပါ။</p>
          ) : (
            safeFoodList.map((item) => (
              <div key={item._id} className="admin-row-card">
                <div className="admin-row-media">
                  <img
                    src={
                      item.image
                        ? `${url}/images/${item.image}`
                        : "https://placehold.co/60"
                    }
                    alt={item.name}
                  />
                  <div>
                    <h4>{item.name}</h4>
                    <p className="admin-sub-text">
                      {item.category} • MMK{" "}
                      {Number(item.price || 0).toLocaleString()}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveProduct(item._id)}
                  className="admin-del-btn"
                >
                  Delete
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: SOFTWARES MANAGEMENT */}
      {activeTab === "softwares" && (
        <div className="admin-list-box">
          {safeSoftwareList.length === 0 ? (
            <p className="admin-empty">Software မရှိသေးပါ။</p>
          ) : (
            safeSoftwareList.map((soft) => (
              <div key={soft._id} className="admin-row-card">
                <div className="admin-row-media">
                  <img
                    src={
                      soft.image
                        ? `${url}/images/${soft.image}`
                        : "https://placehold.co/60"
                    }
                    alt={soft.name}
                  />
                  <div>
                    <h4>{soft.name}</h4>
                    <p className="admin-sub-text">
                      {soft.category} • {soft.platform}{" "}
                      {soft.version ? `• ${soft.version}` : ""}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveSoftware(soft._id)}
                  className="admin-del-btn"
                >
                  Delete
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: NEWSFEED POSTS MANAGEMENT */}
      {activeTab === "posts" && (
        <div className="admin-list-box">
          {safePosts.length === 0 ? (
            <p className="admin-empty">Newsfeed Post မရှိသေးပါ။</p>
          ) : (
            safePosts.map((post) => (
              <div key={post._id} className="admin-row-card">
                <div className="admin-row-info">
                  <h4>{post.authorName || post.userName || "User Post"}</h4>
                  <p className="admin-sub-text">
                    {post.content || post.text || post.description || "Post"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemovePost(post._id)}
                  className="admin-del-btn"
                >
                  Delete
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;