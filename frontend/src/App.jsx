import React, {
  useEffect,
  useState,
  lazy,
  Suspense,
  Component,
} from "react";
import Navbar from "./components/Navbar/Navbar";
import { Route, Routes, useLocation } from "react-router-dom";
import Home from "./pages/Home/Home";
import Footer from "./components/Footer/Footer";
import LoginPopup from "./components/LoginPopup/LoginPopup";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import MobileBottomNav from "./components/MobileBottomNav/MobileBottomNav";
import GlobalVideoCall from "./components/GlobalVideoCall/GlobalVideoCall";
import BackgroundUploadBanner from "./components/BackgroundUploadBanner/BackgroundUploadBanner";
import AlibabaFloatingDock from "./components/AlibabaFloatingDock/AlibabaFloatingDock";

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
      <AlibabaFloatingDock />
    </>
  );
};

export default App;