import React, { useContext } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { StoreContext } from "../../context/StoreContext";
import "./MobileBottomNav.css";

const MobileBottomNav = ({ setShowLogin }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { token, cartItems } = useContext(StoreContext);

  const activeToken =
    token ||
    (typeof window !== "undefined" ? localStorage.getItem("token") : "");

  const totalCartCount = Object.values(cartItems || {}).reduce(
    (sum, qty) => sum + (Number(qty) > 0 ? Number(qty) : 0),
    0
  );

  const handleProtectedNav = (path) => {
    if (!activeToken) {
      if (typeof setShowLogin === "function") {
        setShowLogin(true);
      }
      return;
    }
    navigate(path);
  };

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <button
        type="button"
        onClick={() => navigate("/")}
        className={`mob-nav-item ${pathname === "/" ? "active" : ""}`}
      >
        <span className="mob-nav-icon">🏠</span>
        <span className="mob-nav-label">Home</span>
      </button>

      <button
        type="button"
        onClick={() => navigate("/feed")}
        className={`mob-nav-item ${pathname === "/feed" ? "active" : ""}`}
      >
        <span className="mob-nav-icon">📰</span>
        <span className="mob-nav-label">Feed</span>
      </button>

      <button
        type="button"
        onClick={() => navigate("/softwares")}
        className={`mob-nav-item ${pathname === "/softwares" ? "active" : ""}`}
      >
        <span className="mob-nav-icon">💿</span>
        <span className="mob-nav-label">Apps</span>
      </button>

      <button
        type="button"
        onClick={() => navigate("/cart")}
        className={`mob-nav-item ${pathname === "/cart" ? "active" : ""}`}
      >
        <div className="mob-icon-wrap">
          <span className="mob-nav-icon">🛒</span>
          {totalCartCount > 0 && (
            <span className="mob-cart-badge">
              {totalCartCount > 99 ? "99+" : totalCartCount}
            </span>
          )}
        </div>
        <span className="mob-nav-label">Cart</span>
      </button>

      <button
        type="button"
        onClick={() => handleProtectedNav("/profile")}
        className={`mob-nav-item ${pathname === "/profile" ? "active" : ""}`}
      >
        <span className="mob-nav-icon">👤</span>
        <span className="mob-nav-label">
          {activeToken ? "My IBRIDGE" : "Sign In"}
        </span>
      </button>
    </nav>
  );
};

export default MobileBottomNav;