import React, { useContext, useState, useMemo, useEffect } from "react";
import "./AppDownload.css";
import { StoreContext } from "../../context/StoreContext";
import { toast } from "react-toastify";

const AppDownload = () => {
  const { url, software_list, addToCart, searchTerm, setSearchTerm } =
    useContext(StoreContext);
  const [visibleCount, setVisibleCount] = useState(12);
  const [platformFilter, setPlatformFilter] = useState("ALL");

  useEffect(() => {
    setVisibleCount(12);
  }, [searchTerm, platformFilter]);

  const handleDownload = (fileName) => {
    if (!fileName) {
      toast.warning("Download ဖိုင် မရှိသေးပါခင်ဗျာ။");
      return;
    }
    const cleanBase = String(url || "").replace(/\/+$/, "");
    const fullUrl = String(fileName).startsWith("http")
      ? fileName
      : `${cleanBase}/download/${fileName}`;

    window.open(fullUrl, "_blank", "noopener,noreferrer");
  };

  const platforms = useMemo(() => {
    if (!Array.isArray(software_list)) return ["ALL"];
    const set = new Set();
    software_list.forEach((item) => {
      if (item?.platform && String(item.platform).trim()) {
        set.add(String(item.platform).trim());
      }
    });
    return ["ALL", ...Array.from(set)];
  }, [software_list]);

  const filteredSoftwares = useMemo(() => {
    const list = Array.isArray(software_list) ? software_list : [];
    const keyword =
      searchTerm && searchTerm.trim() !== ""
        ? searchTerm.toLowerCase().trim()
        : "";

    return list.filter((item) => {
      const matchesPlatform =
        platformFilter === "ALL" ||
        String(item?.platform || "").toLowerCase() ===
          platformFilter.toLowerCase();

      if (!matchesPlatform) return false;
      if (!keyword) return true;

      return (
        (item.name && item.name.toLowerCase().includes(keyword)) ||
        (item.category && item.category.toLowerCase().includes(keyword)) ||
        (item.platform && item.platform.toLowerCase().includes(keyword)) ||
        (item.description && item.description.toLowerCase().includes(keyword))
      );
    });
  }, [software_list, searchTerm, platformFilter]);

  const isSearching = Boolean(searchTerm && searchTerm.trim() !== "");
  const displayedSoftwares = isSearching
    ? filteredSoftwares
    : filteredSoftwares.slice(0, visibleCount);

  const cleanBaseUrl = String(url || "").replace(/\/+$/, "");

  return (
    <section className="ali-app-dl-wrap" id="app-download">
      <div className="ali-app-dl-panel">
        <div className="ali-app-dl-header">
          <div>
            <span className="ali-app-dl-eyebrow">
              SOFTWARE &amp; UTILITY REPOSITORY
            </span>
            <h2>IBRIDGE Softwares &amp; Apps</h2>
            <p className="ali-app-dl-subtitle">
              Download verified diagnostics, drivers, OS utilities &amp; licensed
              tools for better hardware workflow.
            </p>
          </div>

          <div className="ali-app-dl-meta">
            <span className="ali-app-dl-count">
              {filteredSoftwares.length}{" "}
              {filteredSoftwares.length === 1 ? "package" : "packages"}
            </span>
          </div>
        </div>

        {platforms.length > 1 && (
          <div className="ali-app-dl-filters" role="tablist">
            {platforms.map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setPlatformFilter(plat)}
                className={`ali-app-dl-filter-btn ${
                  platformFilter === plat ? "active" : ""
                }`}
              >
                {plat === "ALL" ? "All Platforms" : plat}
              </button>
            ))}
          </div>
        )}

        {isSearching && (
          <div className="ali-app-dl-search-banner">
            <span>
              &ldquo;{searchTerm}&rdquo; နှင့် ကိုက်ညီသော ရလဒ် (
              {filteredSoftwares.length}) ခု တွေ့ရှိပါသည်
            </span>
            {typeof setSearchTerm === "function" && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="ali-app-dl-clear-btn"
              >
                ✕ Clear Search
              </button>
            )}
          </div>
        )}

        <div className="software-download-grid">
          {displayedSoftwares.length > 0 ? (
            displayedSoftwares.map((item) => {
              const priceNum = Number(item.price || 0);
              const imgSrc = item.image
                ? String(item.image).startsWith("http")
                  ? item.image
                  : `${cleanBaseUrl}/images/${item.image}`
                : "https://placehold.co/300x220";

              return (
                <article key={item._id} className="software-card">
                  <div className="software-thumb-box">
                    <img
                      src={imgSrc}
                      alt={item.name}
                      loading="lazy"
                      width="180"
                      height="180"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "https://placehold.co/300x220";
                      }}
                      className="software-icon"
                    />
                  </div>

                  <div className="software-info">
                    <div className="software-badges-row">
                      <span className="badge">
                        {item.platform || "Windows"}
                        {item.version ? ` • v${item.version}` : ""}
                      </span>
                      <span className="license-pill">
                        {priceNum === 0
                          ? item.license || "Free"
                          : "Licensed"}
                      </span>
                    </div>

                    <h3 title={item.name}>{item.name}</h3>
                    <p className="file-size">
                      Size: {item.fileSize || "N/A"} •{" "}
                      {item.license || (priceNum === 0 ? "Free" : "Paid")}
                    </p>
                    <p className="desc">{item.description}</p>
                  </div>

                  <div className="software-card-footer">
                    {priceNum === 0 ? (
                      <button
                        type="button"
                        onClick={() => handleDownload(item.downloadUrl)}
                        className="download-btn"
                      >
                        ↓ Download Free
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(item._id)}
                        className="buy-btn"
                      >
                        Buy Now ({priceNum.toLocaleString()} Kyats)
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          ) : (
            <div className="loading-text">
              {isSearching
                ? `"${searchTerm}" နှင့် ကိုက်ညီသော Software မတွေ့ပါ...`
                : "Software များ မရှိသေးပါ..."}
            </div>
          )}
        </div>

        {!isSearching && visibleCount < filteredSoftwares.length && (
          <div className="ali-app-dl-more-wrap">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 12)}
              className="ali-app-dl-more-btn"
            >
              Software များ ထပ်ကြည့်ရန် ({filteredSoftwares.length - visibleCount}{" "}
              ခု ကျန်သေးသည်) ↓
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default AppDownload;