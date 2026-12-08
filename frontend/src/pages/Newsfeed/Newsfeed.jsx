import React, {
  useState,
  useEffect,
  useContext,
  useMemo,
  useRef,
  useCallback,
} from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { StoreContext } from "../../context/StoreContext";
import { useNavigate } from "react-router-dom";
import "./Newsfeed.css";

const BRAND_NAME = "PHONEY STARK INDUSTRIES";
const BRAND_SHORT = "PS";

const REACTION_META = {
  like: { emoji: "👍", label: "Like", color: "#2563eb", weight: 1.0 },
  love: { emoji: "❤️", label: "Love", color: "#e11d48", weight: 1.6 },
  haha: { emoji: "😂", label: "Haha", color: "#eab308", weight: 1.35 },
  wow: { emoji: "😮", label: "Wow", color: "#f97316", weight: 1.4 },
  care: { emoji: "🤗", label: "Care", color: "#f59e0b", weight: 1.45 },
  sad: { emoji: "😢", label: "Sad", color: "#64748b", weight: 1.2 },
  angry: { emoji: "😡", label: "Angry", color: "#dc2626", weight: 1.25 },
};

const REACTION_KEYS = Object.keys(REACTION_META);

const toTimestamp = (dateInput, fallback = 0) => {
  if (!dateInput) return fallback;
  const ts = new Date(dateInput).getTime();
  return Number.isFinite(ts) ? ts : fallback;
};

const getAuthenticatedUserId = (user, token) => {
  if (!token && !user) return null;
  if (user?._id) return String(user._id);
  if (user?.id) return String(user.id);
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      if (payload?.id) return String(payload.id);
      if (payload?._id) return String(payload._id);
      if (payload?.userId) return String(payload.userId);
    } catch {
      return null;
    }
  }
  return null;
};

const getIsAdminUser = (user, storeRole, token) => {
  if (storeRole === "admin" || user?.role === "admin" || user?.isAdmin === true) {
    return true;
  }
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      if (payload?.role === "admin" || payload?.isAdmin === true) return true;
    } catch {
      // ignore
    }
  }
  return false;
};

const getCurrentUserName = (user) => {
  if (!user) return "";
  if (user?.name) return user.name;
  if (user?.username) return user.username;
  if (user?.email) return user.email.split("@")[0];
  return `${BRAND_NAME} Member`;
};

const formatRelativeTime = (dateInput) => {
  if (!dateInput) return "ယခုလေးတင်";
  const ts = toTimestamp(dateInput, NaN);
  if (!Number.isFinite(ts)) return "ယခုလေးတင်";

  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "ယခုလေးတင်";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} မိနစ်အကြာ`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} နာရီအကြာ`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} ရက်အကြာ`;
  return new Date(ts).toLocaleDateString("my-MM");
};

const getPostMediaSrc = (item, baseUrl = "") => {
  if (!item) return "";
  if (item.tempMediaUrl) return item.tempMediaUrl;
  const cleanBase = String(baseUrl || "").replace(/\/+$/, "");

  if (item.mediaFileId) {
    return `${cleanBase}/api/post/media/${item.mediaFileId}`;
  }
  if (item.videoUrl) {
    return /^https?:|^blob:|^data:/i.test(item.videoUrl)
      ? item.videoUrl
      : `${cleanBase}/images/${item.videoUrl}`;
  }
  if (item.image) {
    return /^https?:|^blob:|^data:/i.test(item.image)
      ? item.image
      : `${cleanBase}/images/${item.image}`;
  }
  return "";
};

const isVideoMedia = (item) => {
  if (!item) return false;
  if (item?.mediaType === "video" || item?.isReel) return true;
  const target =
    item?.videoUrl ||
    item?.image ||
    item?.tempMediaUrl ||
    item?.fileName ||
    "";
  if (
    /^data:video\//i.test(target) ||
    (/^blob:/i.test(target) && item?.mediaType === "video")
  ) {
    return true;
  }
  return /\.(mp4|webm|mov|m4v|avi|mkv|m3u8)(\?.*)?$/i.test(target);
};

const extractCreatedPost = (payload, fallbackMeta = {}) => {
  const raw =
    payload?.data?.post ||
    payload?.data ||
    payload?.post ||
    payload?.lastCompletedPost ||
    payload;

  if (!raw || typeof raw !== "object") return null;
  const normalizedId = raw._id || raw.id || `post_${Date.now()}`;

  return {
    ...fallbackMeta,
    ...raw,
    _id: normalizedId,
    author: raw.author || fallbackMeta.author || `${BRAND_NAME} Member`,
    userId: raw.userId || fallbackMeta.userId,
    content: raw.content ?? fallbackMeta.content ?? "",
    mediaFileId: raw.mediaFileId || fallbackMeta.mediaFileId || "",
    mediaType: raw.mediaType || fallbackMeta.mediaType || "image",
    createdAt: raw.createdAt || new Date().toISOString(),
    isPosting: false,
  };
};

const rankFeedPosts = (
  posts = [],
  sortMode = "smart",
  { currentUserId = null, hiddenPostIds = new Set(), authorAffinity = {} } = {}
) => {
  if (!Array.isArray(posts)) return [];

  const visiblePosts = posts.filter((p) => {
    const id = p?._id || p?.id;
    return id && !hiddenPostIds.has(String(id));
  });

  if (sortMode === "latest") {
    return [...visiblePosts].sort((a, b) => {
      if (a?.isPosting && !b?.isPosting) return -1;
      if (!a?.isPosting && b?.isPosting) return 1;
      return toTimestamp(b?.createdAt, 0) - toTimestamp(a?.createdAt, 0);
    });
  }

  const now = Date.now();
  return [...visiblePosts].sort((a, b) => {
    const scorePost = (p) => {
      if (p?.isPosting) return 1e13;

      const reactions = Array.isArray(p?.reactions) ? p.reactions : [];
      const comments = Array.isArray(p?.comments) ? p.comments : [];
      const sharesCount = Number(p?.sharesCount || p?.shares || 0);

      const reactionScore = reactions.reduce((sum, r) => {
        const w = REACTION_META[r?.type]?.weight || 1.0;
        return sum + w * 2.2;
      }, 0);

      const commentScore = comments.length * 4.0;
      const shareScore = sharesCount * 5.0;
      const mediaBoost =
        p?.mediaFileId || p?.image || p?.videoUrl || p?.tempMediaUrl ? 2.5 : 0;

      const authorKey = String(p?.userId || p?.author || "");
      const affinityBoost =
        authorKey && authorAffinity[authorKey]
          ? authorAffinity[authorKey] * 4.5
          : 0;

      const createdTs = toTimestamp(p?.createdAt, now);
      const ageMinutes = Math.max(0.1, (now - createdTs) / (1000 * 60));
      const justPostedBoost =
        currentUserId &&
        String(p?.userId) === String(currentUserId) &&
        ageMinutes < 10
          ? 25
          : 0;

      const ageHours = Math.max(0.1, ageMinutes / 60);
      const gravity = sortMode === "trending" ? 1.05 : 1.35;
      const recencyDecay = Math.pow(ageHours + 2, gravity);

      const totalEngagement =
        reactionScore +
        commentScore +
        shareScore +
        mediaBoost +
        affinityBoost +
        justPostedBoost +
        1;

      return totalEngagement / recencyDecay;
    };

    return scorePost(b) - scorePost(a);
  });
};

const rankReelVideos = (reels = [], reelMetrics = {}) => {
  if (!Array.isArray(reels)) return [];
  const now = Date.now();

  return [...reels].sort((a, b) => {
    const scoreReel = (r) => {
      const id = String(r?._id || r?.id || "");
      const metric = reelMetrics[id] || {};
      const reactions = Array.isArray(r?.reactions) ? r.reactions : [];
      const comments = Array.isArray(r?.comments) ? r.comments : [];
      const views = Math.max(1, Number(r?.views || metric.views || 1));

      const likes = reactions.length + Number(metric.extraLikes || 0);
      const engagementRate = (likes * 2.0 + comments.length * 3.5) / views;
      const completionRate = Math.min(1.5, Number(metric.completionRate || 0.5));
      const watchSeconds = Number(metric.watchSeconds || 0);

      const ageHours = Math.max(
        0.2,
        (now - toTimestamp(r?.createdAt, now)) / (1000 * 60 * 60)
      );
      const freshness = 1 / Math.pow(ageHours + 1.5, 0.85);

      return (
        engagementRate * 25 +
        completionRate * 12 +
        Math.min(10, watchSeconds / 15) +
        freshness * 5
      );
    };

    return scoreReel(b) - scoreReel(a);
  });
};

const Newsfeed = () => {
  const store = useContext(StoreContext) || {};
  const {
    url = "",
    token = localStorage.getItem("token") || "",
    user = null,
    role: storeRole = "",
    activeUpload,
    startBackgroundUpload,
    cancelBackgroundUpload,
    setShowLogin,
  } = store;

  const navigate = useNavigate();

  const isUploading = Boolean(activeUpload?.isUploading);
  const currentUserId = useMemo(
    () => getAuthenticatedUserId(user, token),
    [user, token]
  );
  const isAdmin = useMemo(
    () => getIsAdminUser(user, storeRole, token),
    [user, storeRole, token]
  );
  const isAuthenticated = Boolean(currentUserId);
  const displayAuthor = useMemo(
    () => (isAuthenticated ? getCurrentUserName(user) : "IBRIDGE"),
    [isAuthenticated, user]
  );

  const [posts, setPosts] = useState([]);
  const [sortMode, setSortMode] = useState("smart");
  const [newPostText, setNewPostText] = useState("");
  const [isReelPost, setIsReelPost] = useState(false);
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState(null);
  const [mediaType, setMediaType] = useState("image");
  const [loading, setLoading] = useState(false);
  const [fetchingPosts, setFetchingPosts] = useState(true);

  const [savedPostIds, setSavedPostIds] = useState(() => {
    try {
      const raw = JSON.parse(
        localStorage.getItem("ibridge_saved_posts") || "[]"
      );
      return new Set(Array.isArray(raw) ? raw.map(String) : []);
    } catch {
      return new Set();
    }
  });
  const [hiddenPostIds, setHiddenPostIds] = useState(() => new Set());
  const [authorAffinity, setAuthorAffinity] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("ibridge_author_affinity") || "{}") ||
        {}
      );
    } catch {
      return {};
    }
  });

  const [activeReelIndex, setActiveReelIndex] = useState(null);
  const [reelsMuted, setReelsMuted] = useState(false);
  const [reelMetrics, setReelMetrics] = useState({});
  const [swipeDeltaY, setSwipeDeltaY] = useState(0);

  const [openReactionPickerId, setOpenReactionPickerId] = useState(null);
  const [openCommentBoxId, setOpenCommentBoxId] = useState(null);
  const [commentInputs, setCommentInputs] = useState({});

  const videoRefs = useRef(new Map());
  const reelVideoRef = useRef(null);
  const reelWatchStartRef = useRef(null);
  const pickerCloseTimer = useRef(null);
  const uploadAbortControllerRef = useRef(null);
  const touchStartYRef = useRef(null);
  const lockedReelIdsRef = useRef(null);

  const authHeaders = useMemo(
    () => (token ? { token, Authorization: `Bearer ${token}` } : {}),
    [token]
  );

  const upsertPostToFeed = useCallback((incomingPost, replaceTempId = null) => {
    if (!incomingPost) return;
    const targetId = String(incomingPost._id || incomingPost.id || "");
    if (!targetId) return;

    setPosts((prev) => {
      const withoutTemp = replaceTempId
        ? prev.filter((p) => String(p._id || p.id) !== String(replaceTempId))
        : prev.filter(
            (p) => !p.isPosting || String(p._id || p.id) !== targetId
          );

      const existingIdx = withoutTemp.findIndex(
        (p) => String(p._id || p.id) === targetId
      );

      if (existingIdx !== -1) {
        const copy = [...withoutTemp];
        copy[existingIdx] = {
          ...copy[existingIdx],
          ...incomingPost,
          isPosting: false,
        };
        return copy;
      }

      return [{ ...incomingPost, isPosting: false }, ...withoutTemp];
    });
  }, []);

  const requireAuth = useCallback(
    (actionLabel = "ဤလုပ်ဆောင်ချက်ကို လုပ်ဆောင်ရန်") => {
      if (isAuthenticated) return true;
      toast.info(`${actionLabel} ဦးစွာ Login ဝင်ပါ`);
      if (typeof setShowLogin === "function") {
        setShowLogin(true);
      }
      return false;
    },
    [isAuthenticated, setShowLogin]
  );

  const bumpAuthorAffinity = useCallback((authorKey, delta = 1) => {
    if (!authorKey) return;
    setAuthorAffinity((prev) => {
      const key = String(authorKey);
      const nextValue = Math.min(
        20,
        Math.max(0, (Number(prev[key]) || 0) + delta)
      );
      const updated = { ...prev, [key]: nextValue };
      try {
        localStorage.setItem("ibridge_author_affinity", JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const pauseAllExcept = useCallback((activePostId = null) => {
    videoRefs.current.forEach((videoEl, id) => {
      if (id !== activePostId && videoEl && !videoEl.paused) {
        videoEl.pause();
      }
    });
  }, []);

  const handleVideoPlay = useCallback(
    (activePostId) => {
      pauseAllExcept(activePostId);
    },
    [pauseAllExcept]
  );

  const registerVideoRef = useCallback((postId, el) => {
    if (el) {
      videoRefs.current.set(postId, el);
    } else {
      videoRefs.current.delete(postId);
    }
  }, []);

  const rankedPosts = useMemo(
    () =>
      rankFeedPosts(posts, sortMode, {
        currentUserId,
        hiddenPostIds,
        authorAffinity,
      }),
    [posts, sortMode, currentUserId, hiddenPostIds, authorAffinity]
  );

  const shortReels = useMemo(() => {
    const videoItems = posts.filter((p) => {
      if (!p || p.isPosting) return false;
      const id = p._id || p.id;
      if (id && hiddenPostIds.has(String(id))) return false;
      return isVideoMedia(p);
    });
    return rankReelVideos(videoItems, reelMetrics);
  }, [posts, hiddenPostIds, reelMetrics]);

  useEffect(() => {
    if (activeReelIndex === null) {
      lockedReelIdsRef.current = null;
    } else if (!lockedReelIdsRef.current && Array.isArray(shortReels)) {
      lockedReelIdsRef.current = shortReels.map((r) => String(r._id || r.id));
    }
  }, [activeReelIndex, shortReels]);

  const orderedShortReels = useMemo(() => {
    if (activeReelIndex === null || !Array.isArray(lockedReelIdsRef.current)) {
      return shortReels;
    }

    const byId = new Map(shortReels.map((r) => [String(r._id || r.id), r]));
    const ordered = [];

    for (const id of lockedReelIdsRef.current) {
      if (byId.has(id)) {
        ordered.push(byId.get(id));
        byId.delete(id);
      }
    }

    byId.forEach((rem) => ordered.push(rem));
    return ordered;
  }, [shortReels, activeReelIndex]);

  useEffect(() => {
    if (activeReelIndex === null) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("reel-viewer-open");

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setActiveReelIndex(null);
      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        setActiveReelIndex((prev) =>
          prev === null || !orderedShortReels.length
            ? null
            : (prev + 1) % orderedShortReels.length
        );
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        setActiveReelIndex((prev) =>
          prev === null || !orderedShortReels.length
            ? null
            : (prev - 1 + orderedShortReels.length) % orderedShortReels.length
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove("reel-viewer-open");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeReelIndex, orderedShortReels.length]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const videoEl = entry.target;
          if (
            videoEl &&
            videoEl.tagName === "VIDEO" &&
            !entry.isIntersecting &&
            !videoEl.paused
          ) {
            videoEl.pause();
          }
        });
      },
      { threshold: 0.35 }
    );

    videoRefs.current.forEach((videoEl) => {
      if (videoEl) observer.observe(videoEl);
    });

    return () => observer.disconnect();
  }, [rankedPosts]);

  const fetchPosts = useCallback(async () => {
    try {
      setFetchingPosts(true);
      const cleanBase = String(url || "").replace(/\/+$/, "");
      const res = await axios.get(`${cleanBase}/api/post/list`, {
        headers: authHeaders,
      });
      if (res.data?.success && Array.isArray(res.data.data)) {
        setPosts(res.data.data);
      } else if (Array.isArray(res.data?.posts)) {
        setPosts(res.data.posts);
      }
    } catch (error) {
      console.error("Error fetching posts:", error);
      toast.error("Post များ ဆွဲယူရာတွင် အမှားရှိပါသည်");
    } finally {
      setFetchingPosts(false);
    }
  }, [url, authHeaders]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  useEffect(() => {
    const completedPost = extractCreatedPost(activeUpload?.lastCompletedPost);
    if (!completedPost?._id) return;
    upsertPostToFeed(completedPost);
  }, [activeUpload?.lastCompletedPost, upsertPostToFeed]);

  useEffect(() => {
    return () => {
      if (mediaPreview && mediaPreview.startsWith("blob:")) {
        URL.revokeObjectURL(mediaPreview);
      }
      if (pickerCloseTimer.current) {
        clearTimeout(pickerCloseTimer.current);
      }
    };
  }, [mediaPreview]);

  const handleMediaChange = (e) => {
    if (!requireAuth("ပုံ သို့မဟုတ် ဗီဒီယို ရွေးချယ်ရန်")) {
      e.target.value = "";
      return;
    }

    const file = e.target.files?.item(0);
    if (!file) return;

    if (mediaPreview && mediaPreview.startsWith("blob:")) {
      URL.revokeObjectURL(mediaPreview);
    }

    const isVid =
      file.type.startsWith("video/") ||
      /\.(mp4|webm|mov|m4v|avi|mkv)$/i.test(file.name);

    setMediaFile(file);
    setMediaType(isVid ? "video" : "image");
    if (!isVid) {
      setIsReelPost(false);
    }
    setMediaPreview(URL.createObjectURL(file));
  };

  const clearSelectedMedia = () => {
    if (mediaPreview && mediaPreview.startsWith("blob:")) {
      URL.revokeObjectURL(mediaPreview);
    }
    setMediaFile(null);
    setMediaPreview(null);
    setMediaType("image");
    setIsReelPost(false);
  };

  const handleCancelUpload = useCallback(() => {
    if (uploadAbortControllerRef.current) {
      uploadAbortControllerRef.current.abort();
      uploadAbortControllerRef.current = null;
    }

    if (typeof cancelBackgroundUpload === "function") {
      cancelBackgroundUpload();
    } else if (typeof activeUpload?.cancel === "function") {
      activeUpload.cancel();
    }

    setLoading(false);
    setPosts((prev) => prev.filter((p) => !p.isPosting));
    toast.info("Post တင်နေခြင်းကို ရပ်လိုက်ပါပြီ");
  }, [cancelBackgroundUpload, activeUpload]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!requireAuth("Post တင်ရန်")) return;

    const trimmedText = newPostText.trim();
    if (!trimmedText && !mediaFile) {
      toast.warning("စာသား၊ ဓာတ်ပုံ သို့မဟုတ် ဗီဒီယို တစ်ခုခု ထည့်ပေးပါ");
      return;
    }

    if (isUploading || loading) return;

    pauseAllExcept(null);

    const textToSend = trimmedText;
    const fileToSend = mediaFile;
    const currentMediaType = mediaType;
    const reelFlag = currentMediaType === "video" && isReelPost;
    const tempPreviewUrl = mediaPreview;

    const tempId = `temp_post_${Date.now()}`;
    const optimisticPost = {
      _id: tempId,
      author: displayAuthor,
      userId: currentUserId,
      content: textToSend,
      mediaType: currentMediaType,
      isReel: reelFlag,
      tempMediaUrl: tempPreviewUrl,
      createdAt: new Date().toISOString(),
      reactions: [],
      comments: [],
      isPosting: true,
    };

    upsertPostToFeed(optimisticPost);

    setNewPostText("");
    setMediaFile(null);
    setMediaPreview(null);
    setMediaType("image");
    setIsReelPost(false);

    const controller = new AbortController();
    uploadAbortControllerRef.current = controller;

    const fallbackMeta = {
      author: displayAuthor,
      userId: currentUserId,
      content: textToSend,
      mediaType: currentMediaType,
      isReel: reelFlag,
    };

    if (typeof startBackgroundUpload === "function") {
      setLoading(true);
      try {
        const result = await startBackgroundUpload({
          file: fileToSend,
          author: displayAuthor,
          userId: currentUserId,
          content: textToSend,
          mediaType: currentMediaType,
          isReel: reelFlag,
          signal: controller.signal,
          onSuccess: (newPostData) => {
            const normalized = extractCreatedPost(newPostData, fallbackMeta);
            if (normalized) {
              upsertPostToFeed(normalized, tempId);
            }
          },
        });

        const directNormalized = extractCreatedPost(result, fallbackMeta);
        if (
          directNormalized &&
          (directNormalized._id !== tempId || !fileToSend)
        ) {
          upsertPostToFeed(directNormalized, tempId);
        }
      } catch (err) {
        setPosts((prev) => prev.filter((p) => p._id !== tempId));
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          toast.info("Upload ရပ်တန့်သွားပါပြီ");
        } else {
          console.error("Background upload error:", err);
          toast.error("Post တင်ရာတွင် အမှားရှိပါသည်");
        }
      } finally {
        if (tempPreviewUrl && tempPreviewUrl.startsWith("blob:")) {
          URL.revokeObjectURL(tempPreviewUrl);
        }
        uploadAbortControllerRef.current = null;
        setLoading(false);
      }
      return;
    }

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append("content", textToSend);
      formData.append("author", displayAuthor);
      formData.append("userId", currentUserId);
      formData.append("mediaType", currentMediaType);
      formData.append("isReel", String(reelFlag));
      if (fileToSend) {
        formData.append("media", fileToSend);
      }

      const cleanBase = String(url || "").replace(/\/+$/, "");
      const res = await axios.post(`${cleanBase}/api/post/create`, formData, {
        headers: authHeaders,
        signal: controller.signal,
      });

      const created = extractCreatedPost(res.data, fallbackMeta);
      if (res.data?.success !== false && created) {
        upsertPostToFeed(created, tempId);
        toast.success("Post တင်ပြီးပါပြီ");
      } else {
        setPosts((prev) => prev.filter((p) => p._id !== tempId));
      }
    } catch (error) {
      setPosts((prev) => prev.filter((p) => p._id !== tempId));
      if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
        toast.info("Post တင်ခြင်းကို ရပ်လိုက်ပါပြီ");
      } else {
        console.error("Error creating post:", error);
        toast.error("Post တင်ရာတွင် အမှားရှိပါသည်");
      }
    } finally {
      if (tempPreviewUrl && tempPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(tempPreviewUrl);
      }
      uploadAbortControllerRef.current = null;
      setLoading(false);
    }
  };

  const handleReact = async (postId, type = "like") => {
    if (!requireAuth("Reaction ပေးရန်")) return;
    setOpenReactionPickerId(null);

    const normalizedUserId = String(currentUserId);
    let targetAuthorKey = "";
    let snapshot = null;

    setPosts((prev) => {
      snapshot = prev;
      return prev.map((post) => {
        if (post._id !== postId) return post;
        targetAuthorKey = String(post.userId || post.author || "");
        const list = Array.isArray(post.reactions) ? [...post.reactions] : [];
        const idx = list.findIndex(
          (r) => String(r.userId) === normalizedUserId
        );

        if (idx !== -1) {
          if (list[idx].type === type) {
            list.splice(idx, 1);
          } else {
            list[idx] = { ...list[idx], type };
          }
        } else {
          list.push({ userId: normalizedUserId, userName: displayAuthor, type });
        }

        return { ...post, reactions: list };
      });
    });

    bumpAuthorAffinity(targetAuthorKey, 0.75);

    try {
      const cleanBase = String(url || "").replace(/\/+$/, "");
      const res = await axios.post(
        `${cleanBase}/api/post/react`,
        { postId, userId: normalizedUserId, type },
        { headers: authHeaders }
      );

      if (res.data?.success && Array.isArray(res.data.reactions)) {
        setPosts((prev) =>
          prev.map((p) =>
            p._id === postId ? { ...p, reactions: res.data.reactions } : p
          )
        );
      } else if (snapshot) {
        setPosts(snapshot);
      }
    } catch (error) {
      console.error("Reaction error:", error);
      if (snapshot) setPosts(snapshot);
    }
  };

  const handleAddComment = async (e, postId) => {
    e.preventDefault();
    if (!requireAuth("Comment ရေးရန်")) return;

    const text = (commentInputs[postId] || "").trim();
    if (!text) return;

    const tempComment = {
      _id: `temp_${Date.now()}`,
      user: displayAuthor,
      userId: String(currentUserId),
      text,
      createdAt: new Date().toISOString(),
    };

    let targetAuthorKey = "";
    let snapshot = null;

    setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
    setPosts((prev) => {
      snapshot = prev;
      return prev.map((post) => {
        if (post._id !== postId) return post;
        targetAuthorKey = String(post.userId || post.author || "");
        return {
          ...post,
          comments: [...(post.comments || []), tempComment],
        };
      });
    });

    bumpAuthorAffinity(targetAuthorKey, 1.5);

    try {
      const cleanBase = String(url || "").replace(/\/+$/, "");
      const res = await axios.post(
        `${cleanBase}/api/post/comment`,
        {
          postId,
          user: displayAuthor,
          userId: String(currentUserId),
          text,
        },
        { headers: authHeaders }
      );

      if (res.data?.success && Array.isArray(res.data.comments)) {
        setPosts((prev) =>
          prev.map((p) =>
            p._id === postId ? { ...p, comments: res.data.comments } : p
          )
        );
      } else if (snapshot) {
        setPosts(snapshot);
      }
    } catch (error) {
      console.error("Comment error:", error);
      toast.error("Comment တင်၍မရပါ");
      if (snapshot) setPosts(snapshot);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!requireAuth("Post ဖျက်ရန်")) return;

    let snapshot = null;
    setPosts((prev) => {
      snapshot = prev;
      return prev.filter((p) => p._id !== postId);
    });

    try {
      const cleanBase = String(url || "").replace(/\/+$/, "");
      const res = await axios.post(
        `${cleanBase}/api/post/delete`,
        {
          postId,
          userId: currentUserId,
          role: isAdmin ? "admin" : "user",
          isAdmin,
        },
        { headers: authHeaders }
      );
      if (res.data?.success) {
        toast.success("Post ဖျက်ပြီးပါပြီ");
      } else {
        toast.error(res.data?.message || "Post ဖျက်၍မရပါ");
        if (snapshot) setPosts(snapshot);
      }
    } catch (error) {
      console.error("Delete post error:", error);
      toast.error("Post ဖျက်ရာတွင် အမှားရှိပါသည်");
      if (snapshot) setPosts(snapshot);
    }
  };

  const handleToggleSavePost = useCallback(
    (postId) => {
      if (!requireAuth("Post သိမ်းဆည်းရန်")) return;
      const key = String(postId);
      setSavedPostIds((prev) => {
        const next = new Set(prev);
        if (next.has(key)) {
          next.delete(key);
          toast.info("Saved list ထဲမှ ဖယ်ရှားလိုက်ပါပြီ");
        } else {
          next.add(key);
          toast.success("Post ကို သိမ်းဆည်းပြီးပါပြီ");
        }
        try {
          localStorage.setItem(
            "ibridge_saved_posts",
            JSON.stringify([...next])
          );
        } catch {}
        return next;
      });
    },
    [requireAuth]
  );

  const handleHidePost = useCallback(
    (post) => {
      const id = String(post?._id || post?.id || "");
      if (!id) return;
      setHiddenPostIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      const authorKey = String(post?.userId || post?.author || "");
      bumpAuthorAffinity(authorKey, -1.5);
      toast.info("ဒီ Post မျိုးကို နည်းနိုင်သမျှ လျှော့ပြပါမည်");
    },
    [bumpAuthorAffinity]
  );

  const handleSharePost = useCallback(async (post) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?post=${post._id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${post.author || BRAND_NAME} Post`,
          text: post.content || "",
          url: shareUrl,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Post Link ကို Copy ကူးပြီးပါပြီ");
      }
      setPosts((prev) =>
        prev.map((p) =>
          p._id === post._id
            ? { ...p, sharesCount: Number(p.sharesCount || p.shares || 0) + 1 }
            : p
        )
      );
    } catch {}
  }, []);

  const openPickerForPost = (postId) => {
    if (pickerCloseTimer.current) clearTimeout(pickerCloseTimer.current);
    setOpenReactionPickerId(postId);
  };

  const scheduleClosePicker = () => {
    if (pickerCloseTimer.current) clearTimeout(pickerCloseTimer.current);
    pickerCloseTimer.current = setTimeout(() => {
      setOpenReactionPickerId(null);
    }, 150);
  };

  const recordReelWatchProgress = useCallback((reel, videoEl) => {
    if (!reel?._id) return;
    const startTs = reelWatchStartRef.current;
    reelWatchStartRef.current = Date.now();
    if (!startTs) return;

    const watchedSec = Math.max(0, (Date.now() - startTs) / 1000);
    const duration =
      videoEl?.duration && Number.isFinite(videoEl.duration)
        ? Math.max(1, videoEl.duration)
        : 15;
    const ratio = Math.min(1.5, watchedSec / duration);

    setReelMetrics((prev) => {
      const current = prev[reel._id] || {
        views: 0,
        watchSeconds: 0,
        completionRate: 0.5,
      };
      return {
        ...prev,
        [reel._id]: {
          ...current,
          watchSeconds: current.watchSeconds + watchedSec,
          completionRate: Number(
            ((current.completionRate + ratio) / 2).toFixed(2)
          ),
        },
      };
    });
  }, []);

  const openReelAtIndex = useCallback(
    (index) => {
      if (!orderedShortReels.length) return;
      pauseAllExcept(null);
      const safeIndex = Math.max(
        0,
        Math.min(index, orderedShortReels.length - 1)
      );
      const targetReel = orderedShortReels[safeIndex];
      lockedReelIdsRef.current = orderedShortReels.map((r) =>
        String(r._id || r.id)
      );
      setSwipeDeltaY(0);
      setActiveReelIndex(safeIndex);
      reelWatchStartRef.current = Date.now();

      if (targetReel?._id) {
        setReelMetrics((prev) => {
          const current = prev[targetReel._id] || {
            views: 0,
            watchSeconds: 0,
            completionRate: 0.5,
          };
          return {
            ...prev,
            [targetReel._id]: { ...current, views: current.views + 1 },
          };
        });
      }
    },
    [orderedShortReels, pauseAllExcept]
  );

  const closeReelViewer = useCallback(() => {
    if (activeReelIndex !== null && orderedShortReels[activeReelIndex]) {
      recordReelWatchProgress(
        orderedShortReels[activeReelIndex],
        reelVideoRef.current
      );
    }
    reelWatchStartRef.current = null;
    lockedReelIdsRef.current = null;
    setSwipeDeltaY(0);
    setActiveReelIndex(null);
  }, [activeReelIndex, orderedShortReels, recordReelWatchProgress]);

  const stepReel = useCallback(
    (delta) => {
      if (activeReelIndex === null || !orderedShortReels.length) return;
      const nextIdx = activeReelIndex + delta;
      if (nextIdx < 0 || nextIdx >= orderedShortReels.length) return;
      recordReelWatchProgress(
        orderedShortReels[activeReelIndex],
        reelVideoRef.current
      );
      openReelAtIndex(nextIdx);
    },
    [
      activeReelIndex,
      orderedShortReels,
      recordReelWatchProgress,
      openReelAtIndex,
    ]
  );

  const handleReelTouchStart = (e) => {
    if (!e.touches?.length || activeReelIndex === null) return;
    touchStartYRef.current = e.touches[0].clientY;
    setSwipeDeltaY(0);
  };

  const handleReelTouchMove = (e) => {
    if (touchStartYRef.current === null || !e.touches?.length) return;
    const dy = e.touches[0].clientY - touchStartYRef.current;
    const shellHeight =
      reelVideoRef.current?.parentElement?.clientHeight ||
      window.innerHeight ||
      700;
    const maxDrag = shellHeight * 0.85;
    setSwipeDeltaY(Math.max(-maxDrag, Math.min(maxDrag, dy)));
  };

  const handleReelTouchEnd = () => {
    if (touchStartYRef.current === null || activeReelIndex === null) return;
    const shellHeight =
      reelVideoRef.current?.parentElement?.clientHeight ||
      window.innerHeight ||
      700;
    const threshold = Math.min(110, shellHeight * 0.16);
    if (swipeDeltaY <= -threshold && activeReelIndex < orderedShortReels.length - 1) {
      stepReel(1);
    } else if (swipeDeltaY >= threshold && activeReelIndex > 0) {
      stepReel(-1);
    }
    touchStartYRef.current = null;
    setSwipeDeltaY(0);
  };

  const activeReel =
    activeReelIndex !== null ? orderedShortReels[activeReelIndex] || null : null;

  return (
    <div className="nf-page">
      <div className="nf-container">
        {/* Create Post Composer */}
        <form className="nf-composer-card" onSubmit={handleCreatePost}>
          <div className="nf-composer-head">
            <div className="nf-avatar-badge">
              {(displayAuthor || BRAND_SHORT).charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="nf-composer-author">{displayAuthor}</div>
              <div className="nf-composer-sub">
                စိတ်ကူး၊ ဓာတ်ပုံ၊ ဗီဒီယို သို့မဟုတ် Short Reel မျှဝေပါ
              </div>
            </div>
          </div>

          <textarea
            className="nf-textarea"
            rows={3}
            value={newPostText}
            onChange={(e) => setNewPostText(e.target.value)}
            placeholder={`${displayAuthor} ရေ... ဘာတွေ မျှဝေချင်လဲ?`}
          />

          {mediaPreview && (
            <div className="nf-preview-box">
              {mediaType === "video" ? (
                <video
                  src={mediaPreview}
                  controls
                  playsInline
                  className="nf-preview-media"
                />
              ) : (
                <img
                  src={mediaPreview}
                  alt="Selected preview"
                  className="nf-preview-media"
                />
              )}
              <button
                type="button"
                className="nf-clear-media-btn"
                onClick={clearSelectedMedia}
              >
                ✕
              </button>
            </div>
          )}

          {mediaType === "video" && mediaFile && (
            <label className="nf-reel-toggle">
              <input
                type="checkbox"
                checked={isReelPost}
                onChange={(e) => setIsReelPost(e.target.checked)}
              />
              <span>Short Reel အဖြစ် မျှဝေမည်</span>
            </label>
          )}

          <div className="nf-composer-actions">
            <label className="nf-upload-btn">
              <span>📷 / 🎬 Photo or Video</span>
              <input
                type="file"
                accept="image/*,video/*"
                hidden
                onChange={handleMediaChange}
              />
            </label>

            <div className="nf-composer-right-btns">
              {(loading || isUploading) && (
                <button
                  type="button"
                  className="nf-cancel-btn"
                  onClick={handleCancelUpload}
                >
                  ရပ်မည်
                </button>
              )}
              <button
                type="submit"
                className="nf-submit-btn"
                disabled={loading || isUploading}
              >
                {loading || isUploading ? "တင်နေသည်..." : "Post တင်မည်"}
              </button>
            </div>
          </div>
        </form>

        {/* Top Bar & Sort Modes */}
        <div className="nf-toolbar">
          <div className="nf-toolbar-left">
            <span className="nf-brand-pill">{BRAND_SHORT}</span>
            <h2 className="nf-feed-title">{BRAND_NAME} Newsfeed</h2>
          </div>

          <div className="nf-sort-group">
            <button
              type="button"
              className={`nf-sort-btn ${sortMode === "smart" ? "active" : ""}`}
              onClick={() => setSortMode("smart")}
            >
              ✨ For You
            </button>
            <button
              type="button"
              className={`nf-sort-btn ${sortMode === "trending" ? "active" : ""}`}
              onClick={() => setSortMode("trending")}
            >
              🔥 Trending
            </button>
            <button
              type="button"
              className={`nf-sort-btn ${sortMode === "latest" ? "active" : ""}`}
              onClick={() => setSortMode("latest")}
            >
              🕒 အသစ်ဆုံး
            </button>
          </div>
        </div>

        {/* Feed Posts List */}
        {fetchingPosts && rankedPosts.length === 0 ? (
          <div className="nf-empty-state">Post များ ဆွဲယူနေပါသည်...</div>
        ) : rankedPosts.length === 0 ? (
          <div className="nf-empty-state">Post များ မရှိသေးပါ။</div>
        ) : (
          <div className="nf-posts-list">
            {rankedPosts.map((post) => {
              const postId = post._id || post.id;
              const mediaSrc = getPostMediaSrc(post, url);
              const isVid = isVideoMedia(post);
              const reactions = Array.isArray(post.reactions)
                ? post.reactions
                : [];
              const comments = Array.isArray(post.comments) ? post.comments : [];
              const myReaction = currentUserId
                ? reactions.find(
                    (r) => String(r.userId) === String(currentUserId)
                  )
                : null;
              const isOwner =
                currentUserId &&
                post.userId &&
                String(post.userId) === String(currentUserId);
              const canDelete = Boolean((isAdmin || isOwner) && !post.isPosting);
              const isSaved = savedPostIds.has(String(postId));

              return (
                <article
                  key={postId}
                  className={`nf-post-card ${post.isPosting ? "is-posting" : ""}`}
                >
                  <header className="nf-post-header">
                    <div className="nf-post-author-wrap">
                      <div className="nf-avatar-badge sm">
                        {(post.author || BRAND_SHORT).charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="nf-post-author">
                          {post.author || `${BRAND_NAME} Member`}
                        </div>
                        <div className="nf-post-time">
                          {post.isPosting
                            ? "Upload တင်နေပါသည်..."
                            : formatRelativeTime(post.createdAt)}
                        </div>
                      </div>
                    </div>

                    <div className="nf-post-top-actions">
                      {isVid && (
                        <button
                          type="button"
                          className="nf-mini-btn"
                          onClick={() => {
                            const idx = orderedShortReels.findIndex(
                              (r) => String(r._id || r.id) === String(postId)
                            );
                            openReelAtIndex(idx >= 0 ? idx : 0);
                          }}
                        >
                          🎬 Reel
                        </button>
                      )}
                      <button
                        type="button"
                        className={`nf-mini-btn ${isSaved ? "active" : ""}`}
                        onClick={() => handleToggleSavePost(postId)}
                        title="Save"
                      >
                        🔖
                      </button>
                      <button
                        type="button"
                        className="nf-mini-btn"
                        onClick={() => handleHidePost(post)}
                        title="Hide"
                      >
                        ✕
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          className="nf-mini-btn danger"
                          onClick={() => handleDeletePost(postId)}
                          title="Delete"
                        >
                          🗑
                        </button>
                      )}
                    </div>
                  </header>

                  {post.content && (
                    <p className="nf-post-content">{post.content}</p>
                  )}

                  {mediaSrc && (
                    <div className="nf-media-wrap">
                      {isVid ? (
                        <video
                          ref={(el) => registerVideoRef(postId, el)}
                          src={mediaSrc}
                          controls
                          playsInline
                          preload="metadata"
                          className="nf-post-video"
                          onPlay={() => handleVideoPlay(postId)}
                        />
                      ) : (
                        <img
                          src={mediaSrc}
                          alt={post.content || "Post media"}
                          className="nf-post-img"
                          loading="lazy"
                        />
                      )}
                    </div>
                  )}

                  <div className="nf-post-stats">
                    <span>
                      {reactions.length > 0
                        ? `${reactions.length} Reactions`
                        : "0 Reactions"}
                    </span>
                    <span>{comments.length} Comment</span>
                  </div>

                  <div className="nf-post-actions">
                    <div
                      className="nf-react-wrap"
                      onMouseEnter={() => openPickerForPost(postId)}
                      onMouseLeave={scheduleClosePicker}
                    >
                      {openReactionPickerId === postId && (
                        <div className="nf-reaction-picker">
                          {REACTION_KEYS.map((key) => (
                            <button
                              key={key}
                              type="button"
                              className="nf-reaction-option"
                              onClick={() => handleReact(postId, key)}
                              title={REACTION_META[key].label}
                            >
                              {REACTION_META[key].emoji}
                            </button>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        className={`nf-action-btn ${myReaction ? "reacted" : ""}`}
                        onClick={() =>
                          handleReact(postId, myReaction?.type || "like")
                        }
                      >
                        <span>
                          {myReaction
                            ? REACTION_META[myReaction.type]?.emoji || "👍"
                            : "👍"}
                        </span>
                        <span>
                          {myReaction
                            ? REACTION_META[myReaction.type]?.label || "Like"
                            : "Like"}
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      className="nf-action-btn"
                      onClick={() =>
                        setOpenCommentBoxId((prev) =>
                          prev === postId ? null : postId
                        )
                      }
                    >
                      💬 Comment
                    </button>

                    <button
                      type="button"
                      className="nf-action-btn"
                      onClick={() => handleSharePost(post)}
                    >
                      ↗ Share
                    </button>
                  </div>

                  {openCommentBoxId === postId && (
                    <div className="nf-comments-section">
                      <form
                        className="nf-comment-form"
                        onSubmit={(e) => handleAddComment(e, postId)}
                      >
                        <input
                          type="text"
                          value={commentInputs[postId] || ""}
                          onChange={(e) =>
                            setCommentInputs((prev) => ({
                              ...prev,
                              [postId]: e.target.value,
                            }))
                          }
                          placeholder="Comment ရေးပါ..."
                        />
                        <button type="submit">ပို့မည်</button>
                      </form>

                      <div className="nf-comments-list">
                        {comments.map((c, i) => (
                          <div key={c._id || i} className="nf-comment-item">
                            <strong>{c.user || "User"}:</strong>{" "}
                            <span>{c.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Home Button */}
      <button
        type="button"
        className="nf-floating-home-btn"
        onClick={() => navigate("/")}
        aria-label="Go to Home"
        title="Home"
      >
        <span className="nf-floating-home-icon">←</span>
        <span>Home</span>
      </button>

      {/* Reels Fullscreen Viewer */}
      {activeReel && (
        <div
          className="nf-reel-overlay"
          onTouchStart={handleReelTouchStart}
          onTouchMove={handleReelTouchMove}
          onTouchEnd={handleReelTouchEnd}
        >
          <div
            className="nf-reel-shell"
            style={{
              transform: swipeDeltaY ? `translateY(${swipeDeltaY}px)` : "none",
            }}
          >
            <button
              type="button"
              className="nf-reel-close"
              onClick={closeReelViewer}
            >
              ✕
            </button>

            <video
              ref={reelVideoRef}
              src={getPostMediaSrc(activeReel, url)}
              autoPlay
              loop
              playsInline
              muted={reelsMuted}
              className="nf-reel-video"
            />

            <div className="nf-reel-controls">
              <button
                type="button"
                onClick={() => setReelsMuted((m) => !m)}
              >
                {reelsMuted ? "🔇 Unmute" : "🔊 Mute"}
              </button>
              <button type="button" onClick={() => stepReel(-1)}>
                ↑ Prev
              </button>
              <button type="button" onClick={() => stepReel(1)}>
                ↓ Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Newsfeed;