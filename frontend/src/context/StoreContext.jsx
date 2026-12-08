import React, {
  createContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import axios from "axios";
import { toast } from "react-toastify";

export const StoreContext = createContext(null);

const CHUNK_SIZE = 1 * 1024 * 1024;
const CONCURRENCY = 2;

const toMB = (bytes = 0) => Number((bytes / (1024 * 1024)).toFixed(2));

const resolveApiUrl = (propUrl) => {
  const configuredUrl = propUrl || import.meta.env.VITE_API_URL;

  if (configuredUrl) {
    const cleanedUrl = String(configuredUrl).trim().replace(/\/$/, "");
    if (
      typeof window !== "undefined" &&
      window.location.protocol === "https:" &&
      cleanedUrl.startsWith("http://")
    ) {
      return "";
    }
    return cleanedUrl;
  }

  if (typeof window !== "undefined" && window.location?.hostname) {
    if (window.location.protocol === "https:") return "";

    const hostname = window.location.hostname;
    return hostname === "localhost" || hostname === "127.0.0.1"
      ? "http://localhost:4000"
      : `http://${hostname}:4000`;
  }

  return "http://localhost:4000";
};

const normalizeProductItem = (item) => {
  if (!item || typeof item !== "object") return null;
  const id = item._id || item.id;
  if (!id) return null;
  return {
    ...item,
    _id: id,
    price: Number(item.price) || 0,
  };
};

export const StoreContextProvider = (props) => {
  const url = resolveApiUrl(props.url);

  const [token, setToken] = useState(
    () => localStorage.getItem("token") || ""
  );
  const [role, setRole] = useState(
    () => localStorage.getItem("role") || "user"
  );
  const [userName, setUserName] = useState(
    () => localStorage.getItem("userName") || ""
  );
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [coins, setCoins] = useState(0);
  const [coinLogs, setCoinLogs] = useState([]);
  const [food_list, setFoodList] = useState([]);
  const [software_list, setSoftwareList] = useState([]);
  const [cartItems, setCartItems] = useState({});
  const [searchTerm, setSearchTerm] = useState("");

  const [activeUpload, setActiveUpload] = useState({
    isUploading: false,
    fileName: "",
    mediaType: "video",
    totalMB: 0,
    uploadedMB: 0,
    remainingMB: 0,
    lastCompletedPost: null,
  });

  const isUploadingRef = useRef(false);

  const refreshCoins = useCallback(
    async (authToken = token) => {
      if (!authToken) {
        setCoins(0);
        setCoinLogs([]);
        return;
      }

      try {
        const response = await axios.get(`${url}/api/user/coins`, {
          headers: { token: authToken },
        });
        if (response.data?.success) {
          setCoins(Number(response.data.coins ?? 0));
          setCoinLogs(
            Array.isArray(response.data.coinLogs) ? response.data.coinLogs : []
          );
          if (response.data.user) {
            setUser((prev) => ({ ...(prev || {}), ...response.data.user }));
          }
        }
      } catch (error) {
        console.error("Error fetching user coins:", error);
      }
    },
    [url, token]
  );

  const fetchFoodList = useCallback(async () => {
    try {
      const base = String(url || "").trim().replace(/\/+$/, "");
      const endpoint = base ? `${base}/api/food/list` : "/api/food/list";
      const response = await axios.get(endpoint, {
        params: { _t: Date.now() },
        headers: {
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
        },
      });
      const payload = response.data;
      const rawList = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.foods)
            ? payload.foods
            : Array.isArray(payload?.products)
              ? payload.products
              : null;

      if (rawList) {
        setFoodList(rawList.map(normalizeProductItem).filter(Boolean));
      }
    } catch (error) {
      console.error("Error fetching food list:", error);
    }
  }, [url]);

  const upsertProductInState = useCallback((rawProduct) => {
    const normalized = normalizeProductItem(rawProduct);
    if (!normalized) return;

    const targetId = String(normalized._id);
    setFoodList((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      const existingIdx = list.findIndex(
        (item) => String(item?._id || item?.id || "") === targetId
      );
      if (existingIdx !== -1) {
        const next = [...list];
        next[existingIdx] = { ...next[existingIdx], ...normalized };
        return next;
      }
      return [normalized, ...list];
    });
  }, []);

  const addProductToList = useCallback(
    async (rawProduct, shouldSync = true) => {
      if (rawProduct) {
        upsertProductInState(rawProduct);
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("ibridge:products-updated"));
      }
      if (shouldSync) {
        await fetchFoodList();
      }
    },
    [upsertProductInState, fetchFoodList]
  );

  const fetchSoftwareList = useCallback(async () => {
    try {
      const base = String(url || "").trim().replace(/\/+$/, "");
      const endpoint = base
        ? `${base}/api/software/list`
        : "/api/software/list";
      const response = await axios.get(endpoint, {
        params: { _t: Date.now() },
        headers: {
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
        },
      });
      if (response.data?.success) {
        const list = Array.isArray(response.data.data)
          ? response.data.data
          : Array.isArray(response.data.softwares)
            ? response.data.softwares
            : Array.isArray(response.data.list)
              ? response.data.list
              : [];
        setSoftwareList(list);
      }
    } catch (error) {
      console.error("Error fetching software list:", error);
    }
  }, [url]);

  useEffect(() => {
    fetchFoodList();
    fetchSoftwareList();
  }, [fetchFoodList, fetchSoftwareList]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleProductsUpdated = () => {
      fetchFoodList();
    };
    const handleFocus = () => {
      fetchFoodList();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchFoodList();
      }
    };

    window.addEventListener("ibridge:products-updated", handleProductsUpdated);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const syncInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchFoodList();
      }
    }, 15000);

    return () => {
      window.removeEventListener(
        "ibridge:products-updated",
        handleProductsUpdated
      );
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearInterval(syncInterval);
    };
  }, [fetchFoodList]);

  useEffect(() => {
    if (token) {
      localStorage.setItem("token", token);
      refreshCoins(token);
    } else {
      localStorage.removeItem("token");
      setCoins(0);
      setCoinLogs([]);
    }
  }, [token, refreshCoins]);

  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => {
      refreshCoins(token);
    }, 15000);
    return () => clearInterval(interval);
  }, [token, refreshCoins]);

  useEffect(() => {
    if (role) {
      localStorage.setItem("role", role);
    } else {
      localStorage.removeItem("role");
    }
  }, [role]);

  useEffect(() => {
    if (userName) {
      localStorage.setItem("userName", userName);
    } else {
      localStorage.removeItem("userName");
    }
  }, [userName]);

  useEffect(() => {
    if (user) {
      localStorage.setItem("user", JSON.stringify(user));
    } else {
      localStorage.removeItem("user");
    }
  }, [user]);

  const startBackgroundUpload = useCallback(
    async ({
      file,
      author,
      userId,
      content,
      mediaType = "video",
      onSuccess,
    }) => {
      if (isUploadingRef.current) {
        toast.info("လက်ရှိ ဗီဒီယိုတစ်ခု Background မှာ တင်နေဆဲ ဖြစ်ပါသည်");
        return null;
      }

      isUploadingRef.current = true;
      const totalBytes = file ? file.size : 0;
      const totalMB = toMB(totalBytes);

      setActiveUpload({
        isUploading: true,
        fileName: file?.name || "Post",
        mediaType,
        totalMB,
        uploadedMB: 0,
        remainingMB: totalMB,
        lastCompletedPost: null,
      });

      const updateMB = (loadedBytes) => {
        const safeLoaded = Math.min(totalBytes, Math.max(0, loadedBytes));
        const upMB = toMB(safeLoaded);
        const remMB = toMB(Math.max(0, totalBytes - safeLoaded));
        setActiveUpload((prev) => ({
          ...prev,
          totalMB,
          uploadedMB: upMB,
          remainingMB: remMB,
        }));
      };

      try {
        let data;

        if (file && mediaType === "video") {
          const totalChunks = Math.max(1, Math.ceil(totalBytes / CHUNK_SIZE));
          const uploadId = `vid_${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 8)}`;
          let uploadedBytes = 0;

          const sendChunk = async (index) => {
            const start = index * CHUNK_SIZE;
            const end = Math.min(start + CHUNK_SIZE, totalBytes);
            const chunkSizeBytes = end - start;
            const blobChunk = file.slice(start, end);

            const chunkForm = new FormData();
            chunkForm.append("uploadId", uploadId);
            chunkForm.append("chunkIndex", String(index));
            chunkForm.append("totalChunks", String(totalChunks));
            chunkForm.append("chunk", blobChunk, `${file.name}.part${index}`);

            await axios.post(`${url}/api/post/upload-chunk`, chunkForm, {
              timeout: 0,
              headers: {
                ...(token ? { token } : {}),
              },
            });

            uploadedBytes += chunkSizeBytes;
            updateMB(uploadedBytes);
          };

          let nextIndex = 0;
          const workers = Array.from(
            { length: Math.min(CONCURRENCY, totalChunks) },
            async () => {
              while (nextIndex < totalChunks) {
                const currentIdx = nextIndex;
                nextIndex += 1;
                await sendChunk(currentIdx);
              }
            }
          );

          await Promise.all(workers);

          const completeRes = await axios.post(
            `${url}/api/post/upload-complete`,
            {
              uploadId,
              totalChunks,
              fileName: file.name,
              author,
              userId,
              content,
            },
            {
              timeout: 0,
              headers: {
                "Content-Type": "application/json",
                ...(token ? { token } : {}),
              },
            }
          );

          data = completeRes.data;
        } else {
          const formData = new FormData();
          formData.append("author", author);
          formData.append("userId", userId);
          formData.append("content", content);
          formData.append("mediaType", mediaType);
          if (file) {
            formData.append("media", file, file.name);
          }

          const response = await axios.post(`${url}/api/post/create`, formData, {
            timeout: 0,
            headers: {
              ...(token ? { token } : {}),
            },
            onUploadProgress: (progressEvent) => {
              const loaded = progressEvent.loaded || 0;
              const total = progressEvent.total || totalBytes || loaded;
              const upMB = toMB(loaded);
              const totMB = toMB(total);
              const remMB = toMB(Math.max(0, total - loaded));
              setActiveUpload((prev) => ({
                ...prev,
                totalMB: totMB,
                uploadedMB: upMB,
                remainingMB: remMB,
              }));
            },
          });

          data = response.data;
        }

        if (data?.success) {
          setActiveUpload((prev) => ({
            ...prev,
            uploadedMB: prev.totalMB,
            remainingMB: 0,
            lastCompletedPost: data.data || null,
          }));
          toast.success("Background upload ပြီးမြောက်ပါပြီ!");
          if (onSuccess && data.data) {
            onSuccess(data.data);
          }
          setTimeout(() => {
            setActiveUpload((prev) => ({
              ...prev,
              isUploading: false,
            }));
          }, 1200);
          return data.data;
        } else {
          toast.error(data?.message || "Post တင်၍မရပါ");
          setActiveUpload((prev) => ({
            ...prev,
            isUploading: false,
          }));
          return null;
        }
      } catch (error) {
        console.error("Background upload error:", error);
        const serverMsg =
          error?.response?.data?.message ||
          (error?.response?.status === 413
            ? "ဗီဒီယိုဖိုင် ဆိုဒ် ကြီးလွန်းနေပါသည် (413 Payload Too Large)"
            : "Background upload တွင် အမှားရှိပါသည်");
        toast.error(serverMsg);
        setActiveUpload((prev) => ({
          ...prev,
          isUploading: false,
        }));
        return null;
      } finally {
        isUploadingRef.current = false;
      }
    },
    [url, token]
  );

  useEffect(() => {
    if (!token) {
      setCartItems({});
      return;
    }

    let cancelled = false;
    axios
      .post(`${url}/api/cart/get`, {}, { headers: { token } })
      .then((response) => {
        if (!cancelled && response.data?.success) {
          setCartItems(
            response.data.cartData && typeof response.data.cartData === "object"
              ? response.data.cartData
              : {}
          );
        }
      })
      .catch((error) => {
        console.error("Error fetching cart:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [url, token]);

  const addToCart = useCallback(
    async (itemId) => {
      if (!itemId) return;

      setCartItems((prev) => ({
        ...(prev || {}),
        [itemId]: (Number(prev?.[itemId]) || 0) + 1,
      }));

      if (!token) return;

      try {
        await axios.post(
          `${url}/api/cart/add`,
          { itemId },
          { headers: { token } }
        );
      } catch (error) {
        console.error("Error adding to cart:", error);
      }
    },
    [url, token]
  );

  const removeFromCart = useCallback(
    async (itemId) => {
      if (!itemId) return;

      setCartItems((prev) => {
        const next = { ...(prev || {}) };
        const quantity = Number(next[itemId]) || 0;
        if (quantity <= 1) delete next[itemId];
        else next[itemId] = quantity - 1;
        return next;
      });

      if (!token) return;

      try {
        await axios.post(
          `${url}/api/cart/remove`,
          { itemId },
          { headers: { token } }
        );
      } catch (error) {
        console.error("Error removing from cart:", error);
      }
    },
    [url, token]
  );

  const getTotalCartAmount = useCallback(() => {
    const totals = {};
    (Array.isArray(food_list) ? food_list : []).forEach((item) => {
      totals[String(item._id)] = Number(item.price) || 0;
    });
    (Array.isArray(software_list) ? software_list : []).forEach((item) => {
      totals[String(item._id)] = Number(item.price) || 0;
    });

    return Object.entries(cartItems || {}).reduce((sum, [itemId, quantity]) => {
      return sum + (totals[String(itemId)] || 0) * (Number(quantity) || 0);
    }, 0);
  }, [cartItems, food_list, software_list]);

  const contextValue = {
    url,
    token,
    setToken,
    role,
    setRole,
    user,
    setUser,
    userName,
    setUserName,
    coins,
    setCoins,
    coinLogs,
    setCoinLogs,
    refreshCoins,
    food_list,
    setFoodList,
    fetchFoodList,
    upsertProductInState,
    addProductToList,
    software_list,
    setSoftwareList,
    fetchSoftwareList,
    activeUpload,
    startBackgroundUpload,
    cartItems,
    setCartItems,
    addToCart,
    removeFromCart,
    getTotalCartAmount,
    searchTerm,
    setSearchTerm,
  };

  return (
    <StoreContext.Provider value={contextValue}>
      {props.children}
    </StoreContext.Provider>
  );
};

export default StoreContextProvider;