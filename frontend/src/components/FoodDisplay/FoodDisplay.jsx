import React, { useContext, useState, useMemo, useEffect, useRef } from "react";
import "./FoodDisplay.css";
import { StoreContext } from "../../context/StoreContext";
import FoodItem from "../FoodItem/FoodItem";

const BATCH_SIZE = 12;

const toTimestamp = (item) => {
  const raw = item?.createdAt || item?.updatedAt;
  if (!raw) return null;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : null;
};

const FoodDisplay = ({ category = "All", setCategory }) => {
  const { food_list, fetchFoodList, searchTerm, setSearchTerm } =
    useContext(StoreContext) || {};
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [sortBy, setSortBy] = useState("newest");
  const [isSyncing, setIsSyncing] = useState(false);
  const sentinelRef = useRef(null);

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [category, showSavedOnly, sortBy, searchTerm]);

  useEffect(() => {
    if (typeof fetchFoodList !== "function") return;
    fetchFoodList();
  }, [fetchFoodList]);

  const filteredItems = useMemo(() => {
    if (!Array.isArray(food_list)) return [];
    let list = [...food_list];

    if (searchTerm && searchTerm.trim() !== "") {
      const keyword = searchTerm.toLowerCase().trim();
      list = list.filter(
        (item) =>
          (item.name && item.name.toLowerCase().includes(keyword)) ||
          (item.category && item.category.toLowerCase().includes(keyword)) ||
          (item.description && item.description.toLowerCase().includes(keyword)) ||
          (item.sellerName && item.sellerName.toLowerCase().includes(keyword))
      );
    }

    if (showSavedOnly) {
      const savedIds = JSON.parse(
        localStorage.getItem("ibridge_wishlist") || "[]"
      );
      list = list.filter((item) => savedIds.includes(item._id));
    } else if (category && category !== "All") {
      list = list.filter(
        (item) =>
          String(item.category || "").toUpperCase() ===
          String(category).toUpperCase()
      );
    }

    if (sortBy === "newest") {
      const hasExplicitTimestamps = list.some(
        (item) => toTimestamp(item) !== null
      );
      if (hasExplicitTimestamps) {
        list.sort((a, b) => (toTimestamp(b) || 0) - (toTimestamp(a) || 0));
      }
    } else if (sortBy === "price_low") {
      list.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortBy === "price_high") {
      list.sort((a, b) => Number(b.price) - Number(a.price));
    }

    return list;
  }, [food_list, category, showSavedOnly, sortBy, searchTerm]);

  const isSearching = Boolean(searchTerm && searchTerm.trim() !== "");
  const displayedItems = isSearching
    ? filteredItems
    : filteredItems.slice(0, visibleCount);
  const hasMore = !isSearching && visibleCount < filteredItems.length;

  useEffect(() => {
    if (!hasMore) return;
    const target = sentinelRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const firstEntry = entries[0];
        if (firstEntry?.isIntersecting) {
          setVisibleCount((prev) =>
            Math.min(prev + BATCH_SIZE, filteredItems.length)
          );
        }
      },
      {
        root: null,
        rootMargin: "220px 0px",
        threshold: 0.01,
      }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, filteredItems.length]);

  const handleManualSync = async () => {
    if (typeof fetchFoodList !== "function") return;
    setIsSyncing(true);
    try {
      await fetchFoodList();
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <section className="ali-display-wrap" id="food-display">
      <div className="ali-display-panel">
        <div className="ali-display-header">
          <div>
            <span className="ali-display-eyebrow">
              READY-TO-SHIP &amp; WHOLESALE LISTINGS
            </span>
            <h2>
              {category && category !== "All"
                ? `${category} — Verified Products`
                : "Laptops, Computers, Parts & Accessories"}
            </h2>
          </div>

          <div className="ali-display-controls">
            {category &&
              category !== "All" &&
              typeof setCategory === "function" && (
                <button
                  type="button"
                  onClick={() => setCategory("All")}
                  className="ali-display-clear-btn"
                >
                  Category: {category} ✕
                </button>
              )}

            <span className="ali-count-pill">
              {filteredItems.length}{" "}
              {filteredItems.length === 1 ? "item" : "items"} available
            </span>

            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              className="food-sync-btn"
            >
              {isSyncing ? "Refreshing..." : "↻ Refresh Items"}
            </button>

            <button
              type="button"
              onClick={() => setShowSavedOnly((prev) => !prev)}
              className={`ali-display-saved-btn ${showSavedOnly ? "active" : ""}`}
            >
              {showSavedOnly ? "♥ Saved Only" : "♡ Saved Items"}
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="ali-display-sort"
            >
              <option value="newest">Sort: Latest Arrivals</option>
              <option value="price_low">Price: Low to High</option>
              <option value="price_high">Price: High to Low</option>
            </select>
          </div>
        </div>

        {isSearching && (
          <div className="ali-display-search-banner">
            <span>
              Search results for &ldquo;{searchTerm}&rdquo; ({filteredItems.length}{" "}
              matches)
            </span>
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="ali-display-clear-btn"
            >
              ✕ Clear Search
            </button>
          </div>
        )}

        {displayedItems.length === 0 ? (
          <div className="ali-display-empty">
            {isSearching
              ? `No matching products found for "${searchTerm}".`
              : showSavedOnly
                ? "No saved products in your shortlist yet."
                : "No products available in this category yet."}
          </div>
        ) : (
          <div className="food-display-list">
            {displayedItems.map((item) => (
              <FoodItem
                key={item._id}
                id={item._id}
                name={item.name}
                description={item.description}
                price={item.price}
                image={item.image}
                sellerName={item.sellerName}
              />
            ))}
          </div>
        )}

        {hasMore ? (
          <div ref={sentinelRef} className="auto-load-sentinel">
            <span>
              Scroll down for more products ({filteredItems.length - visibleCount}{" "}
              more)...
            </span>
          </div>
        ) : (
          filteredItems.length > 0 && (
            <div className="auto-load-end">
              <span>Showing all {filteredItems.length} products</span>
            </div>
          )
        )}
      </div>
    </section>
  );
};

export default FoodDisplay;