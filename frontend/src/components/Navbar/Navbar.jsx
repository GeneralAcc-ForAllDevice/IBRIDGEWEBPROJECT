import React, {
  useContext,
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import "./Navbar.css";
import { assets, menu_list } from "../../assets/frontend_assets/assets";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { StoreContext } from "../../context/StoreContext";
import { toast } from "react-toastify";
import axios from "axios";

const RATE_MMK_PER_COIN = 1; // 1 Coin = 1 MMK

const NAV_CATEGORY_GROUPS = [
  { id: "ALL", label: "Categories for you", matches: [] },
  {
    id: "ELECTRONICS",
    label: "Consumer Electronics",
    matches: ["LAPTOP NEW", "LAPTOP SECOND", "DESKTOP PC", "MONITOR"],
  },
  {
    id: "STORAGE",
    label: "RAM & Storage",
    matches: ["RAM", "SSD", "HDD", "USB DRIVE"],
  },
  {
    id: "PARTS",
    label: "Parts & Displays",
    matches: ["BATTERY", "LCD DISPLAY", "KEYBOARD", "SPEAKER"],
  },
  {
    id: "ACCESSORIES",
    label: "Peripherals & More",
    matches: ["PRINTER", "MOUSE", "HEADSET", "OTHER"],
  },
];

const FALLBACK_CATEGORIES = [
  "LAPTOP NEW",
  "LAPTOP SECOND",
  "DESKTOP PC",
  "MONITOR",
  "RAM",
  "SSD",
  "HDD",
  "USB DRIVE",
  "BATTERY",
  "LCD DISPLAY",
  "KEYBOARD",
  "SPEAKER",
  "PRINTER",
  "MOUSE",
  "HEADSET",
  "OTHER",
];

const Navbar = ({ setShowLogin }) => {
  const [menu, setMenu] = useState("home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [activeCatGroup, setActiveCatGroup] = useState("ALL");
  const catCloseTimerRef = useRef(null);

  const [myId, setMyId] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [unreadChats, setUnreadChats] = useState(0);

  const {
    getTotalCartAmount,
    getTotalCartCount,
    setSearchTerm,
    token,
    setToken,
    coins,
    setCoins,
    userAvatar,
    setUserAvatar,
    userName,
    setUserName,
    url,
    refreshCoins,
  } = useContext(StoreContext);

  const navigate = useNavigate();
  const { pathname } = useLocation();
  const prevPendingRef = useRef(0);

  const activeToken =
    token ||
    (typeof window !== "undefined" ? localStorage.getItem("token") : "");

  const clearCatTimer = useCallback(() => {
    if (catCloseTimerRef.current) {
      clearTimeout(catCloseTimerRef.current);
      catCloseTimerRef.current = null;
    }
  }, []);

  const openCatDropdown = useCallback(() => {
    clearCatTimer();
    setCatDropdownOpen(true);
  }, [clearCatTimer]);

  const closeCatDropdownDelayed = useCallback(() => {
    clearCatTimer();
    catCloseTimerRef.current = setTimeout(() => {
      setCatDropdownOpen(false);
    }, 150);
  }, [clearCatTimer]);

  useEffect(() => {
    return () => clearCatTimer();
  }, [clearCatTimer]);

  useEffect(() => {
    setCatDropdownOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (pathname === "/") setMenu("home");
    else if (pathname === "/service") setMenu("service");
    else if (pathname === "/softwares") setMenu("softwares");
    else if (pathname === "/feed") setMenu("feed");
    else if (pathname.startsWith("/chat")) setMenu("chat");
    else if (pathname === "/buy-coins" || pathname === "/coins/kpay")
      setMenu("coins");
    else if (pathname === "/transfer") setMenu("transfer");
  }, [pathname]);

  useEffect(() => {
    if (!activeToken) {
      setMyId("");
      setPendingCount(0);
      setUnreadChats(0);
      return;
    }

    if (typeof refreshCoins === "function") {
      refreshCoins(activeToken);
    }

    const fetchSocialBadgeCounts = async () => {
      try {
        const res = await axios.get(`${url}/api/chat/users`, {
          headers: { token: activeToken },
        });
        if (res.data?.success) {
          const currentUserId = res.data.myId || "";
          setMyId(currentUserId);

          const requests = Array.isArray(res.data.friendRequests)
            ? res.data.friendRequests
            : [];
          const count = requests.length;
          setPendingCount(count);

          if (count > prevPendingRef.current && prevPendingRef.current >= 0) {
            toast.info(
              `🔔 သင့်ထံ Friend Request (${count} ခု) ရောက်ရှိနေပါသည်`,
              {
                toastId: "friend_req_toast",
                autoClose: 2500,
              }
            );
          }
          prevPendingRef.current = count;
        }
      } catch {
        // silent fail
      }

      try {
        const readCounts = JSON.parse(
          localStorage.getItem("chat_read_counts") || "{}"
        );
        const activity = JSON.parse(
          localStorage.getItem("chat_last_activity") || "{}"
        );
        const totalUnread = Object.keys(activity).reduce((sum, userId) => {
          const last = Number(activity[userId] || 0);
          const read = Number(readCounts[userId] || 0);
          return sum + (last > read ? 1 : 0);
        }, 0);
        setUnreadChats(totalUnread);
      } catch {
        setUnreadChats(0);
      }
    };

    fetchSocialBadgeCounts();
    const interval = setInterval(() => {
      if (typeof refreshCoins === "function") {
        refreshCoins(activeToken);
      }
      fetchSocialBadgeCounts();
    }, 5000);

    return () => clearInterval(interval);
  }, [activeToken, url, refreshCoins]);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userName");
    localStorage.removeItem("userAvatar");
    setToken("");
    setUserName("");
    setUserAvatar("");
    if (typeof setCoins === "function") setCoins(0);
    setMyId("");
    setPendingCount(0);
    setUnreadChats(0);
    setMobileMenuOpen(false);
    navigate("/");
    toast.success("Logout ဖြစ်သွားပါပြီ");
  };

  const allCategoryItems = useMemo(() => {
    const safeMenu = Array.isArray(menu_list) ? menu_list : [];
    const map = new Map();

    safeMenu.forEach((item) => {
      const label = String(item?.menu_name || "").trim();
      if (!label) return;
      map.set(label.toUpperCase(), {
        menu_name: label,
        menu_image: item?.menu_image || "",
      });
    });

    FALLBACK_CATEGORIES.forEach((cat) => {
      const upper = cat.toUpperCase();
      if (!map.has(upper)) {
        map.set(upper, { menu_name: cat, menu_image: "" });
      }
    });

    return Array.from(map.values());
  }, []);

  const dropdownItems = useMemo(() => {
    if (activeCatGroup === "ALL") return allCategoryItems;
    const grp = NAV_CATEGORY_GROUPS.find((g) => g.id === activeCatGroup);
    const matches = Array.isArray(grp?.matches)
      ? grp.matches.map((m) => m.toUpperCase())
      : [];
    const matched = allCategoryItems.filter((item) =>
      matches.includes(item.menu_name.toUpperCase())
    );
    return matched.length > 0 ? matched : allCategoryItems;
  }, [allCategoryItems, activeCatGroup]);

  const handlePickCategory = useCallback(
    (catName) => {
      setCatDropdownOpen(false);
      setMobileMenuOpen(false);
      window.dispatchEvent(
        new CustomEvent("ibridge:select-category", { detail: catName })
      );
      if (pathname !== "/") {
        navigate("/");
        setTimeout(() => {
          document
            .getElementById("food-display")
            ?.scrollIntoView({ behavior: "smooth" });
        }, 120);
      } else {
        document
          .getElementById("food-display")
          ?.scrollIntoView({ behavior: "smooth" });
      }
    },
    [pathname, navigate]
  );

  const numericCoins = Number(coins ?? 0);
  const balanceMMK = numericCoins * RATE_MMK_PER_COIN;
  const cartCount =
    typeof getTotalCartCount === "function" ? getTotalCartCount() : 0;
  const cartAmount =
    typeof getTotalCartAmount === "function" ? getTotalCartAmount() : 0;

  const cleanUrl = String(url || "").trim().replace(/\/+$/, "");
  const dbAvatarSrc = myId
    ? `${cleanUrl}/api/user/avatar/${myId}?t=${encodeURIComponent(
        userAvatar || ""
      )}`
    : "";
  const storedAvatarSrc = userAvatar
    ? /^https?:\/\//i.test(userAvatar) ||
      String(userAvatar).startsWith("data:")
      ? userAvatar
      : `${cleanUrl}/images/${String(userAvatar).replace(/^\/+/, "")}`
    : "";
  const avatarSrc =
    dbAvatarSrc || storedAvatarSrc || assets.profile_icon || "";

  const totalSocialBadge = pendingCount + unreadChats;
  const activeGroupObj = NAV_CATEGORY_GROUPS.find(
    (g) => g.id === activeCatGroup
  );

  return (
    <nav className="ali-nav">
      <div className="ali-top-promo">
        <div className="ali-top-promo-inner">
          <span>
            IBRIDGE Wholesale &amp; Hardware Sourcing: up to 20% off bulk
            picks &amp; 1 Coin = 1 MMK
          </span>
          <button
            type="button"
            onClick={() => navigate("/buy-coins")}
            className="ali-top-promo-cta"
          >
            Get now →
          </button>
        </div>
      </div>

      <div className="ali-nav-main">
        <Link
          to="/"
          className="ali-nav-brand"
          onClick={() => {
            setMenu("home");
            if (typeof setSearchTerm === "function") setSearchTerm("");
            window.dispatchEvent(
              new CustomEvent("ibridge:select-category", { detail: "All" })
            );
          }}
        >
          <span className="ali-brand-mark">IB</span>
          <div className="ali-brand-text">
            <strong>IBRIDGE</strong>
            <small>.com</small>
          </div>
        </Link>

        <div className="ali-nav-right-cluster">
          <div className="ali-deliver-box" title="Delivery Region">
            <span>Deliver to:</span>
            <strong>MM</strong>
          </div>

          <button
            type="button"
            onClick={() => navigate("/buy-coins")}
            className="ali-locale-btn"
            title="Wallet & Coin Rate"
          >
            <span>🌐</span>
            <span>
              MMK-
              {activeToken
                ? `${numericCoins.toLocaleString()}c (${balanceMMK.toLocaleString()})`
                : "1:1"}
            </span>
          </button>

          <Link to="/cart" className="ali-icon-link" title="Shopping Cart">
            <span className="ali-icon-glyph">🛒</span>
            {cartCount > 0 && (
              <span className="ali-icon-badge">{cartCount}</span>
            )}
          </Link>

          <Link
            to="/chat/friends"
            className="ali-icon-link"
            title="Messages & Calls"
          >
            <span className="ali-icon-glyph">✉</span>
            {totalSocialBadge > 0 && (
              <span className="ali-icon-badge">{totalSocialBadge}</span>
            )}
          </Link>

          <Link to="/myorders" className="ali-icon-link" title="My Orders">
            <span className="ali-icon-glyph">📋</span>
          </Link>

          {!activeToken ? (
            <button
              type="button"
              onClick={() => setShowLogin(true)}
              className="ali-signin-link-btn"
            >
              <span className="ali-signin-avatar-icon">👤</span>
              <span>Sign in</span>
            </button>
          ) : (
            <div className="ali-user-menu">
              <button
                type="button"
                onClick={() => navigate("/profile")}
                className="ali-user-trigger"
              >
                <img
                  src={avatarSrc}
                  alt={userName || "User"}
                  className="ali-nav-avatar"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    if (assets.profile_icon) {
                      e.currentTarget.src = assets.profile_icon;
                    }
                  }}
                />
                <span className="ali-user-name">{userName || "Account"}</span>
              </button>

              <div className="ali-user-dropdown">
                <button type="button" onClick={() => navigate("/profile")}>
                  My Profile
                </button>
                <button type="button" onClick={() => navigate("/myorders")}>
                  My Orders (
                  {cartAmount > 0 ? `${cartAmount.toLocaleString()} Ks` : "View"})
                </button>
                <button type="button" onClick={() => navigate("/buy-coins")}>
                  Buy Coins (1:1 MMK)
                </button>
                <button type="button" onClick={() => navigate("/transfer")}>
                  Coin Transfer
                </button>
                <button type="button" onClick={() => navigate("/admin")}>
                  Seller / Admin
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="ali-logout-item"
                >
                  Logout
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            className="ali-mobile-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      <div
        className={`ali-nav-subbar ${mobileMenuOpen ? "open" : ""}`}
        onMouseLeave={closeCatDropdownDelayed}
      >
        <div className="ali-nav-subbar-inner">
          <div className="ali-subbar-left">
            <div
              className="ali-nav-cat-anchor"
              onMouseEnter={openCatDropdown}
              onMouseLeave={closeCatDropdownDelayed}
            >
              <button
                type="button"
                className={`ali-nav-cat-btn ${catDropdownOpen ? "active" : ""}`}
                onMouseEnter={openCatDropdown}
                onClick={() => setCatDropdownOpen((prev) => !prev)}
                aria-expanded={catDropdownOpen}
              >
                <span>☰ All categories</span>
              </button>
            </div>

            <Link
              to="/"
              onClick={() => {
                setMenu("home");
                setMobileMenuOpen(false);
              }}
              className={`ali-nav-sublink ${menu === "home" ? "active" : ""}`}
            >
              Home
            </Link>

            <Link
              to="/service"
              onClick={() => {
                setMenu("service");
                setMobileMenuOpen(false);
              }}
              className={`ali-nav-sublink ${
                menu === "service" ? "active" : ""
              }`}
            >
              Repair Service
            </Link>

            <Link
              to="/softwares"
              onClick={() => {
                setMenu("softwares");
                setMobileMenuOpen(false);
              }}
              className={`ali-nav-sublink ${
                menu === "softwares" ? "active" : ""
              }`}
            >
              Softwares
            </Link>

            <Link
              to="/feed"
              onClick={() => {
                setMenu("feed");
                setMobileMenuOpen(false);
              }}
              className={`ali-nav-sublink ${menu === "feed" ? "active" : ""}`}
            >
              Community Feed
            </Link>

            <Link
              to="/transfer"
              onClick={() => {
                setMenu("transfer");
                setMobileMenuOpen(false);
              }}
              className={`ali-nav-sublink ${
                menu === "transfer" ? "active" : ""
              }`}
            >
              Transfer
            </Link>
          </div>

          <div className="ali-subbar-right">
            <Link to="/buy-coins" className="ali-subbar-info-link">
              Buy Coins
            </Link>
            <Link to="/chat/friends" className="ali-subbar-info-link">
              Help &amp; Chat
            </Link>
            <Link to="/profile" className="ali-subbar-info-link">
              Account
            </Link>
            <Link to="/admin" className="ali-subbar-info-link">
              Sell on IBRIDGE
            </Link>
          </div>
        </div>

        {catDropdownOpen && (
          <div
            className="ali-nav-mega-panel"
            onMouseEnter={openCatDropdown}
            onMouseLeave={closeCatDropdownDelayed}
          >
            <aside className="ali-nav-mega-sidebar">
              {NAV_CATEGORY_GROUPS.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onMouseEnter={() => setActiveCatGroup(grp.id)}
                  onClick={() => {
                    setActiveCatGroup(grp.id);
                    if (grp.id === "ALL") {
                      handlePickCategory("All");
                    }
                  }}
                  className={`ali-nav-mega-side-btn ${
                    activeCatGroup === grp.id ? "active" : ""
                  }`}
                >
                  <span>{grp.label}</span>
                  <span>›</span>
                </button>
              ))}
            </aside>

            <div className="ali-nav-mega-content">
              <div className="ali-nav-mega-head">
                <h4>{activeGroupObj?.label || "Categories for you"}</h4>
                <button
                  type="button"
                  onClick={() => handlePickCategory("All")}
                  className="ali-nav-mega-all-btn"
                >
                  Show All Products
                </button>
              </div>

              <div className="ali-nav-mega-grid">
                {dropdownItems.map((item, idx) => (
                  <button
                    key={`${item.menu_name}-${idx}`}
                    type="button"
                    onClick={() => handlePickCategory(item.menu_name)}
                    className="ali-nav-mega-tile"
                  >
                    <div className="ali-nav-mega-thumb">
                      {item.menu_image ? (
                        <img
                          src={item.menu_image}
                          alt={item.menu_name}
                          loading="lazy"
                        />
                      ) : (
                        <span>{item.menu_name.slice(0, 2)}</span>
                      )}
                    </div>
                    <span className="ali-nav-mega-name">
                      {item.menu_name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;