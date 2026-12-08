import React, {
  useEffect,
  useState,
  lazy,
  Suspense,
  Component,
  useContext,
} from "react";
import Navbar from "./components/Navbar/Navbar";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import Home from "./pages/Home/Home";
import Footer from "./components/Footer/Footer";
import LoginPopup from "./components/LoginPopup/LoginPopup";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import MobileBottomNav from "./components/MobileBottomNav/MobileBottomNav";
import GlobalVideoCall from "./components/GlobalVideoCall/GlobalVideoCall";
import BackgroundUploadBanner from "./components/BackgroundUploadBanner/BackgroundUploadBanner";
import { StoreContext } from "./context/StoreContext";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const AdminDashboard = lazy(() => import("./pages/Admin/AdminDashboard"));
const Softwares = lazy(() => import("./pages/Softwares/Softwares"));
const ServiceCenter = lazy(() => import("./pages/ServiceCenter/ServiceCenter"));
const Cart = lazy(() => import("./pages/Cart/Cart"));
const PlaceOrder = lazy(() => import("./pages/PlaceOrder/PlaceOrder"));
const Verify = lazy(() => import("./pages/Verify/Verify"));
const MyOrders = lazy(() => import("./pages/MyOrders/MyOrders"));
const Profile = lazy(() => import("./pages/Profile/Profile"));
const BuyCoinsKPay = lazy(() => import("./pages/BuyCoinsKPay/BuyCoinsKPay"));
const CoinTransferPage = lazy(() =>
  import("./pages/CoinTransfer/CoinTransferPage")
);
const Chat = lazy(() => import("./pages/Chat/Chat"));
const ProductDetail = lazy(() =>
  import("./pages/ProductDetail/ProductDetail")
);
const Newsfeed = lazy(() => import("./pages/Newsfeed/Newsfeed"));

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "A page error occurred while rendering.",
    };
  }

  componentDidCatch(error, info) {
    console.error("App ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "50vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
            padding: "24px",
            color: "#991b1b",
            background: "#ffffff",
            border: "1px solid #fecaca",
            borderRadius: "12px",
            margin: "24px auto",
            maxWidth: "600px",
            fontFamily: '"Outfit", system-ui, -apple-system, sans-serif',
            textAlign: "center",
          }}
        >
          <div>{this.state.errorMessage}</div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: "" })}
            style={{
              padding: "9px 18px",
              borderRadius: "999px",
              border: "none",
              background: "#ff6a00",
              color: "#ffffff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const getIsMobile = () =>
  typeof window !== "undefined" ? window.innerWidth <= 768 : false;

const FloatingTransferButton = ({ isMobile = false }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { token, coins, refreshCoins } = useContext(StoreContext) || {};

  const activeToken =
    token ||
    (typeof window !== "undefined" ? localStorage.getItem("token") : "");
  const numericCoins = Number(coins ?? 0);
  const balanceMMK = numericCoins * RATE_MMK_PER_COIN;

  useEffect(() => {
    if (!activeToken || typeof refreshCoins !== "function") return;
    refreshCoins(activeToken);

    const interval = setInterval(() => {
      refreshCoins(activeToken);
    }, 5000);

    return () => clearInterval(interval);
  }, [activeToken, refreshCoins]);

  if (pathname.startsWith("/chat") || pathname === "/transfer") {
    return null;
  }

  return (
    <button
      type="button"
      className="floating-transfer-button"
      onClick={() => {
        if (!activeToken) {
          window.dispatchEvent(new CustomEvent("ibridge:open-login"));
          return;
        }
        navigate("/transfer");
      }}
      aria-label="Open Coin Transfer"
      style={{
        position: "fixed",
        left: isMobile ? "14px" : "20px",
        bottom: isMobile ? "78px" : "20px",
        zIndex: 998,
        display: "inline-flex",
        alignItems: "center",
        gap: isMobile ? "8px" : "10px",
        padding: isMobile ? "8px 12px" : "10px 15px",
        borderRadius: "999px",
        border: "1px solid #fed7aa",
        background: "#ffffff",
        color: "#111827",
        boxShadow: "0 8px 22px rgba(17, 24, 39, 0.14)",
        fontFamily: '"Outfit", system-ui, -apple-system, sans-serif',
        cursor: "pointer",
        maxWidth: "calc(100vw - 120px)",
      }}
    >
      <span
        style={{
          width: isMobile ? "26px" : "30px",
          height: isMobile ? "26px" : "30px",
          borderRadius: "50%",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          background: "#ff6a00",
          color: "#ffffff",
          fontFamily: '"JetBrains Mono", monospace',
          fontWeight: 800,
          fontSize: isMobile ? "13px" : "15px",
        }}
      >
        ⇄
      </span>
      <span
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          lineHeight: 1.15,
          overflow: "hidden",
        }}
      >
        <span
          style={{
            fontWeight: 800,
            fontSize: isMobile ? "12px" : "13px",
            color: "#ff6a00",
            whiteSpace: "nowrap",
          }}
        >
          Transfer
        </span>
        <span
          style={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: isMobile ? "10px" : "11px",
            color: "#374151",
            whiteSpace: "nowrap",
          }}
        >
          {activeToken
            ? `MMK ${balanceMMK.toLocaleString()} • ${numericCoins.toLocaleString()}`
            : "1 Coin = 1 MMK"}
        </span>
      </span>
    </button>
  );
};

const FloatingChatButton = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { token } = useContext(StoreContext) || {};
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!token) {
      setUnread(0);
      return;
    }

    const calculateUnread = () => {
      try {
        const readCounts = JSON.parse(
          localStorage.getItem("chat_read_counts") || "{}"
        );
        const activity = JSON.parse(
          localStorage.getItem("chat_last_activity") || "{}"
        );
        const total = Object.keys(activity).reduce((sum, userId) => {
          const last = Number(activity[userId] || 0);
          const read = Number(readCounts[userId] || 0);
          return sum + (last > read ? 1 : 0);
        }, 0);
        setUnread(total);
      } catch {
        setUnread(0);
      }
    };

    calculateUnread();
    const interval = setInterval(calculateUnread, 4000);
    return () => clearInterval(interval);
  }, [token]);

  if (pathname.startsWith("/chat")) return null;

  return (
    <button
      type="button"
      className="floating-chat-button"
      onClick={() => {
        if (!token) {
          window.dispatchEvent(new CustomEvent("ibridge:open-login"));
          return;
        }
        navigate("/chat/friends");
      }}
      aria-label="Open Live Chat"
    >
      <span className="floating-chat-icon">💬</span>
      {unread > 0 && <span className="floating-chat-badge">{unread}</span>}
      <span className="floating-chat-label">Chat</span>
    </button>
  );
};

const App = () => {
  const [showLogin, setShowLogin] = useState(false);
  const [isMobile, setIsMobile] = useState(getIsMobile);
  const { pathname } = useLocation();
  const isChatRoute = pathname.startsWith("/chat");

  useEffect(() => {
    document.body.classList.add("alibaba-theme");
    document.body.style.backgroundColor = "#f5f7fa";
    document.body.style.color = "#111827";
    return () => {
      document.body.classList.remove("alibaba-theme");
    };
  }, []);

  useEffect(() => {
    const openLogin = () => setShowLogin(true);
    window.addEventListener("ibridge:open-login", openLogin);
    return () => window.removeEventListener("ibridge:open-login", openLogin);
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobile(getIsMobile());
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  useEffect(() => {
    document.body.classList.toggle("feed-only-mode", pathname === "/feed");
    return () => document.body.classList.remove("feed-only-mode");
  }, [pathname]);

  useEffect(() => {
    document.body.classList.toggle("chat-only-mode", isChatRoute);
    return () => document.body.classList.remove("chat-only-mode");
  }, [isChatRoute]);

  return (
    <>
      {showLogin ? <LoginPopup setShowLogin={setShowLogin} /> : null}
      <div
        className="app alibaba-app-shell"
        style={{
          paddingBottom: isMobile && !isChatRoute ? "88px" : "0",
          position: "relative",
          zIndex: 1,
          backgroundColor: "#f5f7fa",
          color: "#111827",
          minHeight: "100vh",
        }}
      >
        <Navbar setShowLogin={setShowLogin} />
        <RouteErrorBoundary>
          <Suspense
            fallback={
              <div
                style={{
                  minHeight: "60vh",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#ff6a00",
                  fontWeight: 700,
                  fontFamily: '"JetBrains Mono", monospace',
                }}
              >
                LOADING CATALOG...
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/transfer" element={<CoinTransferPage />} />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/softwares" element={<Softwares />} />
              <Route path="/service" element={<ServiceCenter />} />
              <Route path="/feed" element={<Newsfeed />} />
              <Route path="/chat" element={<Chat />} />
              <Route path="/chat/friends" element={<Chat />} />
              <Route path="/chat/requests" element={<Chat />} />
              <Route path="/chat/find" element={<Chat />} />
              <Route path="/chat/:friendId" element={<Chat />} />
              <Route path="/product/:id" element={<ProductDetail />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/order" element={<PlaceOrder />} />
              <Route path="/verify" element={<Verify />} />
              <Route path="/myorders" element={<MyOrders />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/buy-coins" element={<BuyCoinsKPay />} />
              <Route path="/coins/kpay" element={<BuyCoinsKPay />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </div>

      <GlobalVideoCall />
      <BackgroundUploadBanner isMobile={isMobile} />

      {!isChatRoute && <MobileBottomNav setShowLogin={setShowLogin} />}
      {!isChatRoute && <Footer />}
      <ToastContainer position="top-right" autoClose={1800} theme="light" />
      <FloatingTransferButton isMobile={isMobile} />
      <FloatingChatButton />
    </>
  );
};

export default App;