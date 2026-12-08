import React, {
  useContext,
  useEffect,
  useState,
  useRef,
  useMemo,
  useCallback,
} from "react";
import "./ProductDetail.css";
import { useParams, useNavigate } from "react-router-dom";
import { StoreContext } from "../../context/StoreContext";
import axios from "axios";
import { toast } from "react-toastify";

const QUICK_INQUIRIES = [
  "ပစ္စည်းအခြေအနေ ကောင်းပါသလားခင်ဗျာ?",
  "နောက်ဆုံးဈေး ဘယ်လောက်လဲဗျ?",
  "Delivery ဘယ်လိုပို့ပေးလဲခင်ဗျာ?",
  "Warranty ဘယ်လောက်ပါလဲ?",
];

const VARIANT_OPTIONS = ["Standard", "Pro Pack", "Bulk Lot"];
const SPEC_OPTIONS = ["Grade A", "Tested", "Wholesale"];

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    food_list,
    fetchFoodList,
    addToCart,
    url,
    token,
  } = useContext(StoreContext) || {};

  const safeFoodList = Array.isArray(food_list) ? food_list : [];
  const product = safeFoodList.find((item) => item?._id === id);

  const cleanUrl = String(url || "").trim().replace(/\/+$/, "");

  const resolveProductImages = useCallback(
    (item) => {
      if (!item) return ["https://placehold.co/600x450"];
      const list = [];
      const dbSrc = item._id ? `${cleanUrl}/api/food/image/${item._id}` : "";
      const fileSrc = item.image
        ? /^https?:\/\//i.test(item.image) || String(item.image).startsWith("blob:")
          ? item.image
          : `${cleanUrl}/images/${String(item.image).replace(/^\/+/, "")}`
        : "";

      if (dbSrc) list.push(dbSrc);
      if (fileSrc && !list.includes(fileSrc)) list.push(fileSrc);

      if (Array.isArray(item.images)) {
        item.images.forEach((img) => {
          if (!img) return;
          const resolved =
            /^https?:\/\//i.test(img) || String(img).startsWith("blob:")
              ? img
              : `${cleanUrl}/images/${String(img).replace(/^\/+/, "")}`;
          if (!list.includes(resolved)) list.push(resolved);
        });
      }

      if (list.length === 0) list.push("https://placehold.co/600x450");
      return list;
    },
    [cleanUrl]
  );

  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState(VARIANT_OPTIONS[0]);
  const [selectedSpec, setSelectedSpec] = useState(SPEC_OPTIONS[0]);
  const [activeTab, setActiveTab] = useState("overview");
  const [isWishlisted, setIsWishlisted] = useState(false);

  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [friendStatus, setFriendStatus] = useState("none");
  const [myId, setMyId] = useState("");
  const [isAddingFriend, setIsAddingFriend] = useState(false);

  const [isMessageOpen, setIsMessageOpen] = useState(false);
  const [directMessage, setDirectMessage] = useState("");
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  const [previewOwnSellerBox, setPreviewOwnSellerBox] = useState(false);

  const navTimerRef = useRef(null);

  useEffect(() => {
    if (typeof fetchFoodList === "function") {
      fetchFoodList();
    }

    const handleFocus = () => {
      if (typeof fetchFoodList === "function") {
        fetchFoodList();
      }
    };

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        typeof fetchFoodList === "function"
      ) {
        fetchFoodList();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (navTimerRef.current) {
        clearTimeout(navTimerRef.current);
      }
    };
  }, [fetchFoodList]);

  useEffect(() => {
    setActiveImgIndex(0);
    setQuantity(1);
    setSelectedVariant(VARIANT_OPTIONS[0]);
    setSelectedSpec(SPEC_OPTIONS[0]);
    setIsZoomed(false);
    setActiveTab("overview");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [id]);

  useEffect(() => {
    if (product) {
      setComments(Array.isArray(product.comments) ? product.comments : []);
      setDirectMessage(
        `မင်္ဂလာပါ၊ "${product.name}" (${Number(
          product.price || 0
        ).toLocaleString()} MMK) နဲ့ ပတ်သက်ပြီး သိချင်လို့ပါ။`
      );
      try {
        const saved = JSON.parse(
          localStorage.getItem("ibridge_wishlist") || "[]"
        );
        setIsWishlisted(saved.includes(product._id));
      } catch {
        setIsWishlisted(false);
      }
    } else {
      setComments([]);
    }
  }, [product]);

  useEffect(() => {
    const checkFriendStatus = async () => {
      if (!token || !cleanUrl || !product || !product.userId) return;
      try {
        const res = await axios.get(`${cleanUrl}/api/chat/users`, {
          headers: { token },
        });
        if (res.data?.success) {
          const currentUserId = res.data.myId || "";
          setMyId(currentUserId);
          const friends = Array.isArray(res.data.myFriends)
            ? res.data.myFriends
            : [];
          const allUsers = Array.isArray(res.data.allUsers)
            ? res.data.allUsers
            : [];
          const sellerUser = allUsers.find((u) => u?._id === product.userId);
          const sellerRequests = Array.isArray(sellerUser?.friendRequests)
            ? sellerUser.friendRequests
            : [];

          if (friends.includes(product.userId)) {
            setFriendStatus("friend");
          } else if (currentUserId && sellerRequests.includes(currentUserId)) {
            setFriendStatus("sent");
          } else {
            setFriendStatus("none");
          }
        }
      } catch (error) {
        console.log(error);
      }
    };
    checkFriendStatus();
  }, [token, cleanUrl, product]);

  const galleryImages = useMemo(
    () => resolveProductImages(product),
    [product, resolveProductImages]
  );

  const basePrice = Number(product?.price || 0);
  const priceTiers = useMemo(() => {
    if (!basePrice) return [];
    return [
      { range: "1 - 2 pcs", minQty: 1, unitPrice: basePrice },
      { range: "3 - 4 pcs", minQty: 3, unitPrice: Math.round(basePrice * 0.96) },
      { range: "5 - 9 pcs", minQty: 5, unitPrice: Math.round(basePrice * 0.92) },
      { range: "≥ 10 pcs", minQty: 10, unitPrice: Math.round(basePrice * 0.88) },
    ];
  }, [basePrice]);

  const activeUnitPrice = useMemo(() => {
    if (quantity >= 10) return Math.round(basePrice * 0.88);
    if (quantity >= 5) return Math.round(basePrice * 0.92);
    if (quantity >= 3) return Math.round(basePrice * 0.96);
    return basePrice;
  }, [basePrice, quantity]);

  const totalAmount = activeUnitPrice * quantity;

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCat = safeFoodList.filter(
      (item) => item?._id !== product._id && item?.category === product.category
    );
    const others = safeFoodList.filter(
      (item) => item?._id !== product._id && item?.category !== product.category
    );
    return [...sameCat, ...others].slice(0, 6);
  }, [safeFoodList, product]);

  const handleToggleWishlist = () => {
    if (!product?._id) return;
    try {
      const saved = JSON.parse(localStorage.getItem("ibridge_wishlist") || "[]");
      let updated;
      if (saved.includes(product._id)) {
        updated = saved.filter((itemId) => itemId !== product._id);
        setIsWishlisted(false);
        toast.info("Saved စာရင်းမှ ဖယ်ရှားလိုက်ပါပြီ", { autoClose: 1000 });
      } else {
        updated = [...saved, product._id];
        setIsWishlisted(true);
        toast.success("Saved စာရင်းထဲ သိမ်းလိုက်ပါပြီ", { autoClose: 1000 });
      }
      localStorage.setItem("ibridge_wishlist", JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddQuantityToCart = (goToCart = false) => {
    if (!product?._id) return;
    if (typeof addToCart === "function") {
      for (let i = 0; i < quantity; i += 1) {
        addToCart(product._id);
      }
    }
    toast.success(`${quantity} ခုကို Cart ထဲ ထည့်ပြီးပါပြီ`);
    if (goToCart) {
      navigate("/cart");
    }
  };

  const handleAddFriend = async () => {
    if (!token) {
      toast.error("Add Friend လုပ်ရန် Login အရင်ဝင်ပါ");
      return;
    }
    if (!product?.userId || product.userId === "admin") {
      toast.info("IBRIDGE Official Listing ဖြစ်ပါသည်");
      return;
    }
    if (product.userId === myId) {
      toast.info("ကိုယ်တိုင်တင်ထားသော Product ဖြစ်ပါသည်");
      return;
    }
    if (friendStatus === "friend") {
      toast.info("Seller နှင့် သူငယ်ချင်း ဖြစ်ပြီးသား ဖြစ်ပါသည်");
      return;
    }
    if (friendStatus === "sent") {
      toast.info("Friend Request ပို့ပြီးသား ဖြစ်ပါသည်");
      return;
    }

    setIsAddingFriend(true);
    try {
      const res = await axios.post(
        `${cleanUrl}/api/chat/add-friend`,
        { targetUserId: product.userId },
        { headers: { token } }
      );
      if (res.data?.success) {
        toast.success("Friend Request ပို့ပြီးပါပြီ!");
        setFriendStatus("sent");
      } else {
        toast.info(res.data?.message || "Request status update ဖြစ်ပါပြီ");
        setFriendStatus("sent");
      }
    } catch (error) {
      toast.error("Friend Request ပို့ရာတွင် အမှားရှိနေပါသည်");
    } finally {
      setIsAddingFriend(false);
    }
  };

  const handleSendDirectMessage = async (e) => {
    e.preventDefault();
    if (!token) {
      toast.error("Message ပို့ရန် Login အရင်ဝင်ပါ");
      return;
    }
    if (!directMessage.trim() || !product) return;

    const targetId = product.userId || "admin";
    setIsSendingMsg(true);

    try {
      const payload = {
        receiverId: targetId,
        targetUserId: targetId,
        message: directMessage.trim(),
        text: directMessage.trim(),
        productId: product._id,
      };

      let res;
      try {
        res = await axios.post(`${cleanUrl}/api/chat/send`, payload, {
          headers: { token },
        });
      } catch (err) {
        if (err?.response?.status === 404) {
          res = await axios.post(`${cleanUrl}/api/chat/message`, payload, {
            headers: { token },
          });
        } else {
          throw err;
        }
      }

      if (res?.data?.success) {
        toast.success("Seller ဆီ Message ပို့ပြီးပါပြီ!");
        setIsMessageOpen(false);
        navTimerRef.current = setTimeout(() => {
          navigate("/chat", {
            state: {
              sellerId: targetId,
              sellerName: product.sellerName || "Seller",
            },
          });
        }, 400);
      } else {
        toast.info(res?.data?.message || "Chat ခန်းသို့ သွားနေပါသည်...");
        navigate("/chat", {
          state: {
            sellerId: targetId,
            sellerName: product.sellerName || "Seller",
          },
        });
      }
    } catch (error) {
      toast.info("Chat ခန်းသို့ ဖွင့်ပေးနေပါသည်...");
      navigate("/chat", {
        state: {
          sellerId: targetId,
          sellerName: product.sellerName || "Seller",
          prefillMessage: directMessage.trim(),
        },
      });
    } finally {
      setIsSendingMsg(false);
    }
  };

  const handleCopyProductLink = async () => {
    try {
      const shareUrl = window.location.href;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Product Link ကူးယူပြီးပါပြီ!");
      } else {
        toast.info(shareUrl);
      }
    } catch {
      toast.error("Link ကူးယူ၍ မရပါ");
    }
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      toast.error("Comment ရေးရန် Login အရင်ဝင်ပါ");
      return;
    }
    if (!commentText.trim() || !product?._id) return;

    try {
      const res = await axios.post(
        `${cleanUrl}/api/food/comment`,
        { foodId: product._id, text: commentText.trim() },
        { headers: { token } }
      );
      if (res.data?.success) {
        toast.success(res.data.message || "Comment တင်ပြီးပါပြီ");
        setComments(
          Array.isArray(res.data.comments) ? res.data.comments : []
        );
        setCommentText("");
        if (typeof fetchFoodList === "function") {
          fetchFoodList();
        }
      } else {
        toast.error(res.data?.message || "Comment ပို့၍မရပါ");
      }
    } catch (error) {
      toast.error("Comment ပို့ရာတွင် အမှားရှိနေပါသည်");
    }
  };

  if (!product) {
    return (
      <div className="ali-not-found">
        <h3>Product ရှာမတွေ့ပါ...</h3>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="add-fri-seller-btn"
        >
          Home သို့ ပြန်သွားရန်
        </button>
      </div>
    );
  }

  const currentMainImg =
    galleryImages[activeImgIndex] ||
    galleryImages[0] ||
    "https://placehold.co/600x450";

  const isOwnProduct = Boolean(
    myId && product.userId && String(product.userId) === String(myId)
  );
  const showSellerSection = !isOwnProduct || previewOwnSellerBox;

  return (
    <div className="ali-detail-page">
      <div className="ali-breadcrumb-bar">
        <div className="ali-breadcrumb">
          <span onClick={() => navigate("/")}>Home</span>
          <span>›</span>
          <span>{product.category || "Products"}</span>
          <span>›</span>
          <strong className="ali-breadcrumb-current">{product.name}</strong>
        </div>

        <button
          type="button"
          onClick={handleCopyProductLink}
          className="ali-link-action-btn"
        >
          Copy Product Link
        </button>
      </div>

      <div className="ali-main-grid">
        <div className="ali-gallery-col">
          <div className="ali-gallery-stage">
            <div className="ali-vertical-thumbs">
              {galleryImages.map((imgSrc, idx) => (
                <button
                  key={`${imgSrc}-${idx}`}
                  type="button"
                  onClick={() => setActiveImgIndex(idx)}
                  onMouseEnter={() => setActiveImgIndex(idx)}
                  className={`ali-vthumb-btn ${
                    activeImgIndex === idx ? "active" : ""
                  }`}
                >
                  <img
                    src={imgSrc}
                    alt={`${product.name} ${idx + 1}`}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "https://placehold.co/120x120";
                    }}
                  />
                </button>
              ))}
            </div>

            <div
              className={`ali-main-img-box ${isZoomed ? "zoomed" : ""}`}
              onClick={() => setIsZoomed((prev) => !prev)}
              title="Click to zoom"
            >
              <img
                src={currentMainImg}
                alt={product.name || "Product"}
                onError={(e) => {
                  const legacyFallback = product.image
                    ? /^https?:\/\//i.test(product.image)
                      ? product.image
                      : `${cleanUrl}/images/${String(product.image).replace(
                          /^\/+/,
                          ""
                        )}`
                    : "";
                  if (
                    legacyFallback &&
                    e.currentTarget.src !== legacyFallback
                  ) {
                    e.currentTarget.src = legacyFallback;
                  } else {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "https://placehold.co/600x450";
                  }
                }}
              />

              <div
                className="ali-img-float-btns"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  className={`ali-float-icon-btn ${
                    isWishlisted ? "active" : ""
                  }`}
                  title={isWishlisted ? "Saved" : "Save item"}
                >
                  {isWishlisted ? "♥" : "♡"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsZoomed((prev) => !prev)}
                  className="ali-float-icon-btn"
                  title="Toggle zoom"
                >
                  {isZoomed ? "−" : "+"}
                </button>
              </div>
            </div>
          </div>

          <div className="ali-supplier-card">
            <div className="ali-supplier-top">
              <div className="ali-supplier-avatar">
                {(product.sellerName || "IB").slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="ali-supplier-name">
                  {product.sellerName || "IBRIDGE Official Store"}
                </div>
                <div className="ali-supplier-meta">
                  <span>MM</span>
                  <span>•</span>
                  <span>Mandalay Verified</span>
                  <span>•</span>
                  <span>{product.category || "Hardware"}</span>
                </div>
              </div>
            </div>

            <div className="ali-supplier-stats">
              <div>
                <strong>1 Coin</strong>
                <span>= 1 MMK</span>
              </div>
              <div>
                <strong>≤ 15m</strong>
                <span>Response time</span>
              </div>
              <div>
                <strong>99%</strong>
                <span>Tested stock</span>
              </div>
              <div>
                <strong>4.9/5</strong>
                <span>Store rating</span>
              </div>
            </div>
          </div>
        </div>

        <div className="ali-info-col">
          <h1 className="ali-title">{product.name}</h1>

          <div className="ali-submeta-row">
            <span className="ali-rating-text">★ 4.9 Verified Listing</span>
            <span>•</span>
            <span>Category: {product.category || "General"}</span>
            <span>•</span>
            <span className="ali-in-stock-text">Ready to ship</span>
          </div>

          {priceTiers.length > 0 && (
            <div className="ali-tier-grid">
              {priceTiers.map((tier) => {
                const isSelected = quantity >= tier.minQty;
                return (
                  <button
                    key={tier.range}
                    type="button"
                    className={`ali-tier-cell ${isSelected ? "active" : ""}`}
                    onClick={() => setQuantity(tier.minQty)}
                  >
                    <strong className="ali-tier-price">
                      MMK {tier.unitPrice.toLocaleString()}
                    </strong>
                    <span className="ali-tier-range">{tier.range}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="ali-variations-box">
            <div className="ali-var-group">
              <div className="ali-var-label-row">
                <span className="ali-var-label">
                  Package: <strong>{selectedVariant}</strong>
                </span>
              </div>
              <div className="ali-var-pills">
                {VARIANT_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSelectedVariant(opt)}
                    className={`ali-var-pill ${
                      selectedVariant === opt ? "active" : ""
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="ali-var-group">
              <div className="ali-var-label-row">
                <span className="ali-var-label">
                  Condition: <strong>{selectedSpec}</strong>
                </span>
              </div>
              <div className="ali-var-pills">
                {SPEC_OPTIONS.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => setSelectedSpec(spec)}
                    className={`ali-var-pill ${
                      selectedSpec === spec ? "active" : ""
                    }`}
                  >
                    {spec}
                  </button>
                ))}
              </div>
            </div>

            <div className="ali-var-group ali-qty-inline">
              <span className="ali-var-label">
                Quantity: <strong>{quantity} pcs</strong>
              </span>
              <div className="ali-qty-stepper">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <span>{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                >
                  +
                </button>
              </div>
              <span className="ali-unit-hint">
                Unit: {activeUnitPrice.toLocaleString()} MMK
              </span>
            </div>
          </div>

          {isOwnProduct && (
            <div className="ali-own-banner">
              <small>
                ကိုယ်တိုင်တင်ထားသော Product ဖြစ်ပါသည် (Buyer မြင်ကွင်းတွင်
                Seller ခလုတ်များ ပေါ်ပါမည်)။
              </small>
              <button
                type="button"
                onClick={() => setPreviewOwnSellerBox((prev) => !prev)}
                className="ali-preview-toggle"
              >
                {previewOwnSellerBox ? "Hide" : "Preview"}
              </button>
            </div>
          )}

          {showSellerSection && (
            <div className="seller-box">
              <div className="seller-info">
                <h4>Seller: {product.sellerName || "IBRIDGE Official"}</h4>
                <small>Connect with seller or send a direct message</small>
              </div>

              <div className="ali-seller-btns">
                <button
                  type="button"
                  onClick={handleAddFriend}
                  disabled={isAddingFriend || friendStatus === "friend"}
                  className={`add-fri-seller-btn ${
                    friendStatus === "friend" ? "is-friend" : ""
                  }`}
                >
                  {isAddingFriend
                    ? "Adding..."
                    : friendStatus === "friend"
                    ? "✓ Friends"
                    : friendStatus === "sent"
                    ? "Requested"
                    : "+ Add Friend"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!token) {
                      toast.error("Message ပို့ရန် Login အရင်ဝင်ပါ");
                      return;
                    }
                    setIsMessageOpen((prev) => !prev);
                  }}
                  className="ali-secondary-action-btn"
                >
                  Direct Message
                </button>
              </div>
            </div>
          )}

          {showSellerSection && isMessageOpen && (
            <form
              onSubmit={handleSendDirectMessage}
              className="ali-quick-msg-form"
            >
              <div className="ali-quick-msg-head">
                <strong>
                  Send Message to {product.sellerName || "Seller"}
                </strong>
                <button
                  type="button"
                  onClick={() =>
                    navigate("/chat", {
                      state: {
                        sellerId: product.userId || "admin",
                        sellerName: product.sellerName || "Seller",
                      },
                    })
                  }
                  className="ali-open-chat-link"
                >
                  Open Full Chat →
                </button>
              </div>

              <div className="ali-quick-chips">
                {QUICK_INQUIRIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setDirectMessage(q)}
                    className="ali-chip-btn"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="ali-quick-input-row">
                <input
                  type="text"
                  value={directMessage}
                  onChange={(e) => setDirectMessage(e.target.value)}
                  placeholder="Seller ကို ပို့လိုသော message ရိုက်ပါ..."
                  required
                />
                <button
                  type="submit"
                  disabled={isSendingMsg}
                  className="ali-send-inline-btn"
                >
                  {isSendingMsg ? "Sending..." : "Send"}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="ali-order-card">
          <div className="ali-card-block">
            <h3 className="ali-card-title">Shipping</h3>
            <p className="ali-card-muted">
              Mandalay local delivery &amp; nationwide parcel dispatch. Confirm
              delivery fee &amp; stock availability with seller.
            </p>
          </div>

          <div className="ali-card-divider" />

          <div className="ali-card-block">
            <div className="ali-protection-head">
              <strong>IBRIDGE order protection</strong>
              <span>›</span>
            </div>
            <div className="ali-perk-row">
              <span>✓</span>
              <span>
                <strong>Verified hardware &amp; tested check</strong> before
                handover
              </span>
            </div>
            <div className="ali-perk-row">
              <span>✓</span>
              <span>
                <strong>Coin &amp; MMK wallet</strong> checkout with instant order
                tracking
              </span>
            </div>
          </div>

          <div className="ali-card-divider" />

          <div className="ali-subtotal-box">
            <span>Subtotal ({quantity} pcs)</span>
            <strong>{totalAmount.toLocaleString()} MMK</strong>
          </div>

          <div className="ali-cta-stack">
            <button
              type="button"
              onClick={() => {
                if (!token) {
                  toast.error("Message ပို့ရန် Login အရင်ဝင်ပါ");
                  return;
                }
                setIsMessageOpen(true);
              }}
              className="ali-primary-orange-btn"
            >
              Send inquiry
            </button>

            <button
              type="button"
              onClick={() =>
                navigate("/chat", {
                  state: {
                    sellerId: product.userId || "admin",
                    sellerName: product.sellerName || "Seller",
                  },
                })
              }
              className="ali-outline-dark-btn"
            >
              Chat now
            </button>

            <button
              type="button"
              onClick={() => handleAddQuantityToCart(false)}
              className="add-cart-detail-btn"
            >
              Add to Cart ({quantity})
            </button>

            <button
              type="button"
              onClick={() => handleAddQuantityToCart(true)}
              className="ali-soft-checkout-btn"
            >
              Buy Now / Checkout
            </button>
          </div>
        </aside>
      </div>

      <div className="ali-tabs-section">
        <div className="ali-tabs-bar">
          <button
            type="button"
            className={`ali-tab-btn ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            Product Overview
          </button>
          <button
            type="button"
            className={`ali-tab-btn ${activeTab === "specs" ? "active" : ""}`}
            onClick={() => setActiveTab("specs")}
          >
            Specifications
          </button>
          <button
            type="button"
            className={`ali-tab-btn ${activeTab === "shipping" ? "active" : ""}`}
            onClick={() => setActiveTab("shipping")}
          >
            Shipping &amp; Support
          </button>
        </div>

        <div className="ali-tab-content">
          {activeTab === "overview" && (
            <p className="product-detail-desc">
              {product.description || "အသေးစိတ် ဖော်ပြချက် မရှိသေးပါ။"}
            </p>
          )}

          {activeTab === "specs" && (
            <div className="ali-specs-table">
              <div className="ali-spec-row">
                <span>Product Name</span>
                <strong>{product.name}</strong>
              </div>
              <div className="ali-spec-row">
                <span>Category</span>
                <strong>{product.category || "N/A"}</strong>
              </div>
              <div className="ali-spec-row">
                <span>Selected Package</span>
                <strong>
                  {selectedVariant} ({selectedSpec})
                </strong>
              </div>
              <div className="ali-spec-row">
                <span>Seller</span>
                <strong>{product.sellerName || "IBRIDGE Official"}</strong>
              </div>
              <div className="ali-spec-row">
                <span>Base Price</span>
                <strong>{basePrice.toLocaleString()} MMK</strong>
              </div>
            </div>
          )}

          {activeTab === "shipping" && (
            <div className="ali-shipping-note">
              <p>
                ပစ္စည်းအခြေအနေ၊ ပို့ဆောင်ခနှင့် အာမခံအသေးစိတ်ကို Seller
                ထံသို့ Message မှတစ်ဆင့် တိုက်ရိုက်မေးမြန်းနိုင်ပါသည်။
              </p>
            </div>
          )}
        </div>
      </div>

      {relatedProducts.length > 0 && (
        <div className="ali-related-section">
          <h3>Recommended &amp; Similar Products</h3>
          <div className="ali-related-grid">
            {relatedProducts.map((rel) => {
              const relImages = resolveProductImages(rel);
              const relImg = relImages[0] || "https://placehold.co/300x220";
              return (
                <div
                  key={rel._id}
                  className="ali-related-card"
                  onClick={() => navigate(`/product/${rel._id}`)}
                >
                  <img
                    src={relImg}
                    alt={rel.name}
                    onError={(e) => {
                      const nextFallback = relImages[1];
                      if (
                        nextFallback &&
                        e.currentTarget.src !== nextFallback
                      ) {
                        e.currentTarget.src = nextFallback;
                      } else {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "https://placehold.co/300x220";
                      }
                    }}
                  />
                  <div className="ali-related-body">
                    <span className="ali-related-cat">{rel.category}</span>
                    <h4>{rel.name}</h4>
                    <strong>
                      {Number(rel.price || 0).toLocaleString()} MMK
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="comments-section">
        <h3>Customer Comments &amp; Questions ({comments.length})</h3>

        <form onSubmit={handleCommentSubmit} className="comment-form">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="ဤပစ္စည်းနှင့် ပတ်သက်၍ မေးမြန်းလိုသည်များ / မှတ်ချက်များ ရေးပါ..."
          />
          <button type="submit">Post Comment</button>
        </form>

        <div className="comment-list">
          {comments.length > 0 ? (
            comments.map((c, idx) => (
              <div key={c?.id || c?._id || idx} className="comment-item">
                <div className="comment-header">
                  <strong>{c?.userName || "User"}</strong>
                  <span>{c?.date || ""}</span>
                </div>
                <p>{c?.text || ""}</p>
              </div>
            ))
          ) : (
            <p className="ali-empty-comments">
              Comment မရှိသေးပါ။ ပထမဆုံး မှတ်ချက်ရေးသားသူ ဖြစ်လိုက်ပါ။
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;