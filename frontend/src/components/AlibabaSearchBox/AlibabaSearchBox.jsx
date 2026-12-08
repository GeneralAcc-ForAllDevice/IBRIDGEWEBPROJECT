import React, { useState, useEffect, useContext, useRef } from "react";
import "./AlibabaSearchBox.css";
import { StoreContext } from "../../context/StoreContext";

const AlibabaSearchBox = ({
  placeholder = "laptop i5 16gb ram 512gb ssd",
  onSearchSubmit,
  scrollTargetId = "food-display",
}) => {
  const { searchTerm, setSearchTerm } = useContext(StoreContext);
  const [query, setQuery] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    setQuery(searchTerm || "");
  }, [searchTerm]);

  const scrollToCatalog = () => {
    if (!scrollTargetId) return;
    document
      .getElementById(scrollTargetId)
      ?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (typeof setSearchTerm === "function") {
      setSearchTerm(trimmed);
    }
    if (typeof onSearchSubmit === "function") {
      onSearchSubmit({ query: trimmed });
    }
    scrollToCatalog();
  };

  const handleFileChange = (e) => {
    const pickedFile = e.target.files?.[0];
    if (!pickedFile) return;
    const cleanedName = pickedFile.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[-_]+/g, " ")
      .trim();
    setQuery(cleanedName);
    if (typeof setSearchTerm === "function") {
      setSearchTerm(cleanedName);
    }
    if (typeof onSearchSubmit === "function") {
      onSearchSubmit({ query: cleanedName, file: pickedFile });
    }
    scrollToCatalog();
    e.target.value = "";
  };

  return (
    <div className="ali-sb-wrapper">
      <form onSubmit={handleSubmit} className="ali-sb-box">
        <div className="ali-sb-top-row">
          <input
            type="text"
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              if (typeof setSearchTerm === "function") {
                setSearchTerm(val);
              }
            }}
            placeholder={placeholder}
            aria-label="Search products"
            className="ali-sb-input"
          />
        </div>

        <div className="ali-sb-bottom-row">
          <div className="ali-sb-extras">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ali-sb-extra-btn"
              title="Image Search"
            >
              <svg
                className="ali-sb-svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2.5" />
                <circle cx="9" cy="10" r="1.5" />
                <path d="M21 15l-5-5L5 20" />
              </svg>
              <span>Image Search</span>
            </button>

            <span className="ali-sb-pipe" aria-hidden="true">
              |
            </span>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ali-sb-extra-btn"
              title="Search with File"
            >
              <svg
                className="ali-sb-svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="16" y2="13" />
                <line x1="8" y1="17" x2="13" y2="17" />
              </svg>
              <span>Search with File</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.txt,.csv,.doc,.docx"
              onChange={handleFileChange}
              className="ali-sb-hidden-file"
            />
          </div>

          <button type="submit" className="ali-sb-submit">
            <svg
              className="ali-sb-search-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span>Search</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default AlibabaSearchBox;