import React, { useState, useEffect, useContext, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import "./Home.css";
import AlibabaSearchBox from "../../components/AlibabaSearchBox/AlibabaSearchBox";
import FoodDisplay from "../../components/FoodDisplay/FoodDisplay";
import { StoreContext } from "../../context/StoreContext";
import { menu_list } from "../../assets/frontend_assets/assets";

const QUICK_CAT_SHORTCUTS = [
  "Categories for you",
  "LAPTOP NEW",
  "LAPTOP SECOND",
  "RAM",
  "SSD",
  "LCD DISPLAY",
  "BATTERY",
];

const Home = () => {
  const [category, setCategory] = useState("All");
  const { food_list, url } = useContext(StoreContext);
  const navigate = useNavigate();

  useEffect(() => {
    const onSelectCat = (e) => {
      const next = e?.detail;
      if (next) {
        setCategory(next);
      }
    };
    window.addEventListener("ibridge:select-category", onSelectCat);
    return () =>
      window.removeEventListener("ibridge:select-category", onSelectCat);
  }, []);

  const cleanUrl = String(url || "").replace(/\/+$/, "");

  const getProductImg = useCallback(
    (item) => {
      if (!item) return "https://placehold.co/400x300";
      if (item.image) {
        return String(item.image).startsWith("http") ||
          String(item.image).startsWith("blob:")
          ? item.image
          : `${cleanUrl}/images/${item.image}`;
      }
      if (item._id) return `${cleanUrl}/api/food/image/${item._id}`;
      return "https://placehold.co/400x300";
    },
    [cleanUrl]
  );

  const spotlightProducts = useMemo(() => {
    const list = Array.isArray(food_list) ? food_list : [];
    return list.slice(0, 6);
  }, [food_list]);

  return (
    <main className="ali-home-wrap">
      <section className="ali-search-hero">
        <AlibabaSearchBox scrollTargetId="food-display" />
      </section>

      <section className="ali-trust-strip" aria-label="Marketplace Guarantees">
        <div className="ali-trust-item">
          <span className="ali-trust-icon">✓</span>
          <div>
            <strong>Verified Supplier</strong>
            <p>
              IBRIDGE Mandalay hardware &amp; chip-level repair sourcing
            </p>
          </div>
        </div>

        <div className="ali-trust-item">
          <span className="ali-trust-icon">🛡</span>
          <div>
            <strong>IBRIDGE order protection</strong>
            <p>Transparent coin / MMK wallet &amp; tested component check</p>
          </div>
        </div>

        <div className="ali-trust-item">
          <span className="ali-trust-icon">🚚</span>
          <div>
            <strong>Fast local dispatch</strong>
            <p>Ready-to-ship stock &amp; bulk wholesale tiers in Mandalay</p>
          </div>
        </div>
      </section>

      <section className="ali-discovery-row">
        <aside className="ali-discovery-sidebar">
          {QUICK_CAT_SHORTCUTS.map((label, idx) => {
            const targetCat = idx === 0 ? "All" : label;
            const isActive = category === targetCat;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setCategory(targetCat);
                  document
                    .getElementById("food-display")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className={`ali-discovery-side-btn ${isActive ? "active" : ""}`}
              >
                <span>{label}</span>
                <span>›</span>
              </button>
            );
          })}
        </aside>

        <div className="ali-discovery-card">
          <div className="ali-discovery-head">
            <h3>Browsing history</h3>
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("food-display")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              View more
            </button>
          </div>

          <div className="ali-discovery-pair">
            {spotlightProducts.slice(0, 2).map((item) => {
              const dbFallback = item?._id
                ? `${cleanUrl}/api/food/image/${item._id}`
                : "";
              return (
                <div
                  key={item._id}
                  className="ali-mini-prod"
                  onClick={() =>
                    window.open(
                      `${window.location.origin}/product/${item._id}`,
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                >
                  <img
                    src={getProductImg(item)}
                    alt={item.name}
                    loading="eager"
                    onError={(e) => {
                      if (dbFallback && e.currentTarget.src !== dbFallback) {
                        e.currentTarget.src = dbFallback;
                      } else {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "https://placehold.co/300x220";
                      }
                    }}
                  />
                  <strong>
                    {Number(item.price || 0).toLocaleString()} MMK
                  </strong>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ali-discovery-card">
          <div className="ali-discovery-head">
            <div>
              <h3>Keep looking for</h3>
              <small>Verified hardware</small>
            </div>
          </div>

          <div className="ali-discovery-showcase">
            {menu_list?.[0]?.menu_image ? (
              <img
                src={menu_list[0].menu_image}
                alt={menu_list[0].menu_name}
                loading="lazy"
              />
            ) : (
              <div className="ali-showcase-placeholder">IBRIDGE HARDWARE</div>
            )}
            <button
              type="button"
              onClick={() => {
                setCategory("All");
                document
                  .getElementById("food-display")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              className="ali-discovery-pill-btn"
            >
              Browse Catalog
            </button>
          </div>
        </div>

        <div className="ali-discovery-card ali-discovery-accent-card">
          <div className="ali-discovery-head">
            <h3>Repair &amp; software tools</h3>
          </div>
          <p className="ali-discovery-copy">
            Chip-level motherboard repair, licensed software downloads &amp;
            direct seller chat.
          </p>
          <div className="ali-discovery-cta-group">
            <button
              type="button"
              onClick={() => navigate("/service")}
              className="ali-view-more-dark"
            >
              Repair Service
            </button>
            <button
              type="button"
              onClick={() => navigate("/softwares")}
              className="ali-view-more-light"
            >
              Softwares
            </button>
          </div>
        </div>
      </section>

      <FoodDisplay category={category} setCategory={setCategory} />
    </main>
  );
};

export default Home;