import React, { useContext, useState, useEffect, memo, useCallback } from "react";
import "./FoodItem.css";
import { assets } from "../../assets/frontend_assets/assets";
import { StoreContext } from "../../context/StoreContext";
import { toast } from "react-toastify";

const FoodItem = memo(({ id, name, price, description, image, sellerName }) => {
  const { cartItems, addToCart, removeFromCart, url } = useContext(StoreContext);

  const serverCount = cartItems?.[id] || 0;
  const [instantCount, setInstantCount] = useState(serverCount);
  const [isWishlisted, setIsWishlisted] = useState(false);

  useEffect(() => {
    setInstantCount(cartItems?.[id] || 0);
  }, [cartItems, id]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ibridge_wishlist") || "[]");
      setIsWishlisted(saved.includes(id));
    } catch {
      setIsWishlisted(false);
    }
  }, [id]);

  const handleOpenProductTab = useCallback(() => {
    if (!id) return;
    const productUrl = `${window.location.origin}/product/${id}`;
    window.open(productUrl, "_blank", "noopener,noreferrer");
  }, [id]);

  const handleAdd = (e) => {
    e.stopPropagation();
    setInstantCount((prev) => prev + 1);
    addToCart(id);
    toast.success(`Added "${name}" to cart`, {
      toastId: `add_${id}`,
      autoClose: 1000,
    });
  };

  const handleRemove = (e) => {
    e.stopPropagation();
    setInstantCount((prev) => (prev > 0 ? prev - 1 : 0));
    removeFromCart(id);
  };

  const handleToggleWishlist = (e) => {
    e.stopPropagation();
    try {
      const saved = JSON.parse(localStorage.getItem("ibridge_wishlist") || "[]");
      let updated;
      if (saved.includes(id)) {
        updated = saved.filter((itemId) => itemId !== id);
        setIsWishlisted(false);
        toast.info("Removed from saved list", { autoClose: 1000 });
      } else {
        updated = [...saved, id];
        setIsWishlisted(true);
        toast.success("Saved to shortlist", { autoClose: 1000 });
      }
      localStorage.setItem("ibridge_wishlist", JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
  };

  const handleShareLink = (e) => {
    e.stopPropagation();
    const productUrl = `${window.location.origin}/product/${id}`;
    navigator.clipboard?.writeText(productUrl);
    toast.success("Product link copied", { autoClose: 1200 });
  };

  const cleanUrl = String(url || "").replace(/\/+$/, "");
  const primaryImageSrc = image
    ? String(image).startsWith("http") || String(image).startsWith("blob:")
      ? image
      : `${cleanUrl}/images/${image}`
    : id
      ? `${cleanUrl}/api/food/image/${id}`
      : "";
  const fallbackDbImageSrc = id ? `${cleanUrl}/api/food/image/${id}` : "";
  const itemImageSrc =
    primaryImageSrc || fallbackDbImageSrc || "https://placehold.co/600x450";

  const unitPrice = Number(price || 0);
  const wholesalePrice = Math.round(unitPrice * 0.94);

  return (
    <article className="food-item ali-card" onClick={handleOpenProductTab}>
      <div className="food-item-img-container">
        <img
          src={itemImageSrc}
          alt={name}
          loading="eager"
          width="640"
          height="480"
          decoding="async"
          onError={(e) => {
            if (
              fallbackDbImageSrc &&
              e.currentTarget.src !== fallbackDbImageSrc
            ) {
              e.currentTarget.src = fallbackDbImageSrc;
            } else {
              e.currentTarget.onerror = null;
              e.currentTarget.src = "https://placehold.co/600x450";
            }
          }}
          className="food-item-image"
        />

        <div className="food-item-top-actions">
          <button
            type="button"
            onClick={handleToggleWishlist}
            className={`item-action-pill ${isWishlisted ? "wishlisted" : ""}`}
            title="Save item"
          >
            {isWishlisted ? "♥" : "♡"}
          </button>
          <button
            type="button"
            onClick={handleShareLink}
            className="item-action-pill"
            title="Copy product URL"
          >
            ⎘
          </button>
        </div>

        {instantCount === 0 ? (
          <button
            type="button"
            className="add"
            onClick={handleAdd}
            title="Quick add to cart"
          >
            <img src={assets.add_icon_white} alt="Add to cart" />
          </button>
        ) : (
          <div className="food-item-counter" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={handleRemove} aria-label="Decrease">
              −
            </button>
            <p>{instantCount}</p>
            <button type="button" onClick={handleAdd} aria-label="Increase">
              +
            </button>
          </div>
        )}
      </div>

      <div className="food-item-info">
        <div className="ali-card-tags">
          <span className="ali-ready-badge">Ready to Ship</span>
          <span className="in-stock-tag">Verified Stock</span>
        </div>

        <h3 className="food-item-name" title={name}>
          {name}
        </h3>

        <p className="food-item-desc">{description}</p>

        <div className="ali-price-row">
          <strong className="food-item-price">
            {unitPrice.toLocaleString()} MMK
          </strong>
          {unitPrice > 0 && (
            <span className="ali-wholesale-hint">
              5+ pcs: {wholesalePrice.toLocaleString()} MMK
            </span>
          )}
        </div>

        <div className="ali-moq-line">
          <span>MOQ: 1 pc</span>
          <span>•</span>
          <span>Trade Assurance</span>
        </div>

        <div className="food-item-seller-row">
          <span className="food-item-seller">
            {sellerName || "IBRIDGE Official Store"} • Mandalay
          </span>
        </div>

        <div className="food-item-bottom-row">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenProductTab();
            }}
            className="ali-view-tab-btn"
          >
            View Details
          </button>
          <button type="button" onClick={handleAdd} className="quick-buy-btn">
            + Add to Cart
          </button>
        </div>
      </div>
    </article>
  );
});

export default FoodItem;