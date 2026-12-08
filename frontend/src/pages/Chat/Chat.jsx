import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import "./Chat.css";
import axios from "axios";
import { StoreContext } from "../../context/StoreContext";
import { toast } from "react-toastify";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import UserAvatar from "../../components/UserAvatar";

const QUICK_EMOJIS = ["❤️", "😂", "🔥", "👍", "😭", "✨"];

const Chat = () => {
  const { url, token } = useContext(StoreContext);
  const navigate = useNavigate();
  const location = useLocation();
  const { friendId, id } = useParams();
  const routeId = friendId || id;

  const activeTab = useMemo(() => {
    if (location.pathname.includes("/chat/requests")) return "requests";
    if (location.pathname.includes("/chat/find")) return "all";
    return "friends";
  }, [location.pathname]);

  const [myId, setMyId] = useState("");
  const [allUsers, setAllUsers] = useState([]);
  const [myFriends, setMyFriends] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const [chatImage, setChatImage] = useState(null);
  const [chatImagePreview, setChatImagePreview] = useState(null);
  const [previewFullImg, setPreviewFullImg] = useState(null);
  const [showFriendModal, setShowFriendModal] = useState(false);
  const [friendProfileData, setFriendProfileData] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const chatBoxRef = useRef(null);
  const prevMsgCountRef = useRef(0);

  const [searchUser, setSearchUser] = useState("");
  const [unreadCounts, setUnreadCounts] = useState({});
  const [lastMessagesMap, setLastMessagesMap] = useState({});
  const [lastActivity, setLastActivity] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("chat_last_activity") || "{}");
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (!chatImage) {
      setChatImagePreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(chatImage);
    setChatImagePreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [chatImage]);

  const isUserOnline = (user) => {
    if (!user?.lastActive) return false;
    return Date.now() - new Date(user.lastActive).getTime() < 45000;
  };

  const renderUserAvatar = (user, size = 48, showDot = true, hasRing = false) => {
    const online = isUserOnline(user);
    const bustKey = user?.avatarUpdatedAt || user?.updatedAt || "";

    return (
      <div
        className={`tt-avatar-wrap ${hasRing && online ? "tt-story-ring" : ""}`}
        style={{
          position: "relative",
          width: `${size}px`,
          height: `${size}px`,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <UserAvatar
          user={user}
          baseUrl={url}
          size={size}
          bustKey={bustKey}
          className="tt-avatar-img"
        />
        {showDot && online && (
          <span
            className="tt-online-dot"
            style={{
              width: `${Math.max(11, Math.floor(size * 0.25))}px`,
              height: `${Math.max(11, Math.floor(size * 0.25))}px`,
            }}
          />
        )}
      </div>
    );
  };

  const handleSelectFriend = (friend) => {
    if (!friend?._id) return;
    setSelectedFriend(friend);
    setMessages([]);
    prevMsgCountRef.current = 0;
    navigate(`/chat/${friend._id}`);
  };

  const handleBackToInbox = () => {
    setSelectedFriend(null);
    setMessages([]);
    prevMsgCountRef.current = 0;
    navigate("/chat/friends");
  };

  const startVideoCall = () => {
    if (!selectedFriend) return;
    window.dispatchEvent(
      new CustomEvent("ibridge:start-vc", { detail: selectedFriend })
    );
  };

  const fetchMessages = useCallback(
    async (otherId) => {
      if (!otherId || !token) return;
      try {
        const res = await axios.post(
          `${url}/api/chat/messages`,
          { otherUserId: otherId },
          { headers: { token } }
        );
        if (res.data?.success) {
          const msgs = res.data.data || [];
          setMessages((prev) => {
            if (
              prev.length === msgs.length &&
              prev[prev.length - 1]?._id === msgs[msgs.length - 1]?._id
            ) {
              return prev;
            }
            return msgs;
          });

          if (msgs.length > 0) {
            setLastMessagesMap((prev) => ({
              ...prev,
              [otherId]: msgs[msgs.length - 1],
            }));
          }

          const incomingCount = msgs.filter((m) => m.senderId === otherId).length;
          try {
            const currentReads = JSON.parse(localStorage.getItem("chat_read_counts") || "{}");
            const updated = { ...currentReads, [otherId]: incomingCount };
            localStorage.setItem("chat_read_counts", JSON.stringify(updated));
          } catch {}
          setUnreadCounts((prev) => ({ ...prev, [otherId]: 0 }));
        }
      } catch (error) {}
    },
    [url, token]
  );

  const sendMessageInstant = async (msgText, imgFile = null) => {
    const cleanText = (msgText || "").trim();
    if ((!cleanText && !imgFile) || !selectedFriend?._id || sending) return;

    if (!token) {
      toast.error("Login token မရှိပါ — ပြန်လည် Login ဝင်ပါ");
      return;
    }

    const tempId = `temp_${Date.now()}`;
    const tempImgUrl = imgFile ? URL.createObjectURL(imgFile) : null;

    const optimisticMsg = {
      _id: tempId,
      senderId: myId || "__me__",
      receiverId: selectedFriend._id,
      text: cleanText,
      hasImage: Boolean(imgFile),
      tempPreview: tempImgUrl,
      createdAt: new Date().toISOString(),
      isSending: true,
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setText("");
    setChatImage(null);
    setShowEmojiPicker(false);
    setSending(true);

    const formData = new FormData();
    formData.append("receiverId", selectedFriend._id);
    formData.append("text", cleanText);
    if (imgFile) formData.append("image", imgFile, imgFile.name);

    try {
      const res = await axios.post(`${url}/api/chat/send`, formData, {
        headers: { token },
      });

      if (res.data?.success) {
        const updatedAct = { ...lastActivity, [selectedFriend._id]: Date.now() };
        setLastActivity(updatedAct);
        localStorage.setItem("chat_last_activity", JSON.stringify(updatedAct));
        await fetchMessages(selectedFriend._id);
        if (tempImgUrl) URL.revokeObjectURL(tempImgUrl);
      } else {
        toast.error(res.data?.message || "စာပို့မရပါ");
        setMessages((prev) => prev.filter((m) => m._id !== tempId));
        if (tempImgUrl) URL.revokeObjectURL(tempImgUrl);
      }
    } catch (error) {
      const errMsg =
        error?.response?.data?.message ||
        error?.message ||
        "စာပို့ရာတွင် Network / Server အမှားရှိပါသည်";
      toast.error(errMsg);
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      if (tempImgUrl) URL.revokeObjectURL(tempImgUrl);
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    sendMessageInstant(text, chatImage);
  };

  const handleOpenFriendProfile = async (friendIdToView) => {
    setShowFriendModal(true);
    setLoadingProfile(true);
    setFriendProfileData(null);
    try {
      const res = await axios.post(
        `${url}/api/chat/friend-profile`,
        { friendId: friendIdToView },
        { headers: { token } }
      );
      if (res.data?.success) {
        setFriendProfileData(res.data.profile);
      }
    } catch (error) {
    } finally {
      setLoadingProfile(false);
    }
  };

  const fetchData = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get(`${url}/api/chat/users`, { headers: { token } });
      if (res.data?.success) {
        setMyId(res.data.myId || "");
        const users = res.data.allUsers || [];
        const friends = res.data.myFriends || [];
        setAllUsers(users);
        setMyFriends(friends);
        setMyRequests(res.data.myRequests || []);

        if (routeId && !["friends", "requests", "find"].includes(routeId)) {
          const matchedUser = users.find((u) => u._id === routeId);
          if (matchedUser) {
            setSelectedFriend((prev) =>
              prev?._id === matchedUser._id ? prev : matchedUser
            );
          }
        }

        if (location.state?.sellerId && !routeId) {
          const targetSeller = users.find((u) => u._id === location.state.sellerId);
          if (targetSeller) {
            if (friends.includes(targetSeller._id)) {
              setSelectedFriend(targetSeller);
              navigate(`/chat/${targetSeller._id}`, { replace: true });
            } else {
              navigate("/chat/find", { replace: true });
              setSearchUser(targetSeller.name || "");
            }
          }
        }
      }
    } catch (error) {}
  }, [url, token, routeId, location.state, navigate]);

  useEffect(() => {
    if (!routeId || ["friends", "requests", "find"].includes(routeId)) {
      setSelectedFriend(null);
      return;
    }
    if (allUsers.length > 0) {
      const found = allUsers.find((u) => u._id === routeId);
      if (found) {
        setSelectedFriend((prev) => (prev?._id === found._id ? prev : found));
      }
    }
  }, [routeId, allUsers]);

  const checkAllFriendsActivity = useCallback(async () => {
    if (!token || myFriends.length === 0) return;
    const savedReads = JSON.parse(localStorage.getItem("chat_read_counts") || "{}");
    const savedAct = JSON.parse(localStorage.getItem("chat_last_activity") || "{}");
    let hasActChange = false;
    const newUnreads = {};
    const newLastMsgs = {};

    await Promise.all(
      myFriends.map(async (fId) => {
        try {
          const res = await axios.post(
            `${url}/api/chat/messages`,
            { otherUserId: fId },
            { headers: { token } }
          );
          if (res.data?.success) {
            const msgs = res.data.data || [];
            const incomingMsgs = msgs.filter((m) => m.senderId === fId);
            const readSoFar = savedReads[fId] || 0;

            if (selectedFriend?._id === fId) {
              savedReads[fId] = incomingMsgs.length;
              newUnreads[fId] = 0;
            } else {
              const diff = incomingMsgs.length - readSoFar;
              newUnreads[fId] = diff > 0 ? diff : 0;
            }

            if (msgs.length > 0) {
              const lastMsg = msgs[msgs.length - 1];
              newLastMsgs[fId] = lastMsg;
              const msgTime = lastMsg.createdAt
                ? new Date(lastMsg.createdAt).getTime()
                : msgs.length;
              if ((savedAct[fId] || 0) < msgTime) {
                savedAct[fId] = msgTime;
                hasActChange = true;
              }
            }
          }
        } catch (err) {}
      })
    );

    localStorage.setItem("chat_read_counts", JSON.stringify(savedReads));
    setUnreadCounts(newUnreads);
    setLastMessagesMap((prev) => ({ ...prev, ...newLastMsgs }));
    if (hasActChange) {
      localStorage.setItem("chat_last_activity", JSON.stringify(savedAct));
      setLastActivity({ ...savedAct });
    }
  }, [token, myFriends, selectedFriend, url]);

  useEffect(() => {
    if (!token) {
      toast.error("စကားပြောရန် Login အရင်ဝင်ပါ");
      navigate("/");
    } else {
      fetchData();
      const userInterval = setInterval(fetchData, 10000);
      return () => clearInterval(userInterval);
    }
  }, [token, navigate, fetchData]);

  useEffect(() => {
    if (!token || myFriends.length === 0) return;
    checkAllFriendsActivity();
    const bgInterval = setInterval(checkAllFriendsActivity, 6000);
    return () => clearInterval(bgInterval);
  }, [token, myFriends, checkAllFriendsActivity]);

  useEffect(() => {
    if (!selectedFriend) return;
    fetchMessages(selectedFriend._id);
    const interval = setInterval(() => fetchMessages(selectedFriend._id), 1500);
    return () => clearInterval(interval);
  }, [selectedFriend, fetchMessages]);

  useEffect(() => {
    if (chatBoxRef.current && messages.length !== prevMsgCountRef.current) {
      chatBoxRef.current.scrollTo({
        top: chatBoxRef.current.scrollHeight,
        behavior: prevMsgCountRef.current === 0 ? "auto" : "smooth",
      });
      prevMsgCountRef.current = messages.length;
    }
  }, [messages]);

  const handleAddFriend = async (targetUserId) => {
    try {
      const res = await axios.post(
        `${url}/api/chat/add-friend`,
        { targetUserId },
        { headers: { token } }
      );
      if (res.data?.success) {
        toast.success(res.data.message);
        fetchData();
      }
    } catch (error) {}
  };

  const handleAcceptFriend = async (requesterId) => {
    try {
      const res = await axios.post(
        `${url}/api/chat/accept-friend`,
        { requesterId },
        { headers: { token } }
      );
      if (res.data?.success) {
        toast.success(res.data.message);
        fetchData();
      }
    } catch (error) {}
  };

  const friendUsers = useMemo(() => {
    return allUsers
      .filter((u) => myFriends.includes(u._id))
      .sort((a, b) => {
        const unreadA = unreadCounts[a._id] || 0;
        const unreadB = unreadCounts[b._id] || 0;
        if (unreadB !== unreadA) return unreadB - unreadA;
        return (lastActivity[b._id] || 0) - (lastActivity[a._id] || 0);
      });
  }, [allUsers, myFriends, unreadCounts, lastActivity]);

  const requestUsers = useMemo(
    () => allUsers.filter((u) => myRequests.includes(u._id)),
    [allUsers, myRequests]
  );

  const filteredFindUsers = useMemo(() => {
    return allUsers.filter((u) => {
      if (u._id === myId) return false;
      const query = searchUser.toLowerCase().trim();
      if (!query) return true;
      return (
        (u.name && u.name.toLowerCase().includes(query)) ||
        (u.email && u.email.toLowerCase().includes(query))
      );
    });
  }, [allUsers, myId, searchUser]);

  const totalUnread = Object.values(unreadCounts).reduce((sum, c) => sum + c, 0);

  const formatShortTime = (isoString) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const modalUser =
    friendProfileData ||
    allUsers.find((u) => u._id === selectedFriend?._id) ||
    selectedFriend;

  return (
    <div className="tt-chat-page">
      <div className={`tt-chat-shell ${selectedFriend ? "is-chat-open" : ""}`}>
        <aside className="tt-sidebar">
          <header className="tt-sidebar-header">
            <button
              type="button"
              className="tt-icon-btn"
              onClick={() => navigate("/")}
              aria-label="Back to Home"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>

            <div className="tt-header-title-wrap">
              <h1>Inbox</h1>
              {totalUnread > 0 && <span className="tt-total-pill">{totalUnread}</span>}
            </div>

            <button
              type="button"
              className="tt-icon-btn"
              onClick={() => navigate("/chat/find")}
              aria-label="Discover People"
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="20" y1="8" x2="20" y2="14" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
            </button>
          </header>

          {friendUsers.length > 0 && (
            <div className="tt-stories-row">
              {friendUsers.slice(0, 12).map((u) => (
                <button
                  key={u._id}
                  type="button"
                  className="tt-story-item"
                  onClick={() => handleSelectFriend(u)}
                >
                  {renderUserAvatar(u, 54, true, true)}
                  <span className="tt-story-name">{u.name?.split(" ")[0]}</span>
                </button>
              ))}
            </div>
          )}

          <nav className="tt-tabs">
            <button
              type="button"
              className={`tt-tab ${activeTab === "friends" ? "active" : ""}`}
              onClick={() => {
                setSelectedFriend(null);
                navigate("/chat/friends");
              }}
            >
              Messages
            </button>
            <button
              type="button"
              className={`tt-tab ${activeTab === "requests" ? "active" : ""}`}
              onClick={() => {
                setSelectedFriend(null);
                navigate("/chat/requests");
              }}
            >
              Requests
              {requestUsers.length > 0 && (
                <span className="tt-tab-dot">{requestUsers.length}</span>
              )}
            </button>
            <button
              type="button"
              className={`tt-tab ${activeTab === "all" ? "active" : ""}`}
              onClick={() => {
                setSelectedFriend(null);
                navigate("/chat/find");
              }}
            >
              Discover
            </button>
          </nav>

          {activeTab === "all" && (
            <div className="tt-search-wrap">
              <div className="tt-search-box">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a8b91" strokeWidth="2.2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  value={searchUser}
                  onChange={(e) => setSearchUser(e.target.value)}
                  placeholder="Search name or email..."
                />
                {searchUser && (
                  <button type="button" onClick={() => setSearchUser("")} className="tt-clear-search">
                    ✕
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="tt-list-scroll">
            {activeTab === "friends" &&
              (friendUsers.length > 0 ? (
                friendUsers.map((u) => {
                  const unread = unreadCounts[u._id] || 0;
                  const online = isUserOnline(u);
                  const lastMsg = lastMessagesMap[u._id];
                  const previewText = lastMsg
                    ? lastMsg.hasImage && !lastMsg.text
                      ? "📷 Sent a photo"
                      : `${lastMsg.senderId === myId ? "You: " : ""}${lastMsg.text}`
                    : online
                    ? "Active now"
                    : "Tap to chat";

                  return (
                    <div
                      key={u._id}
                      onClick={() => handleSelectFriend(u)}
                      className={`tt-user-row ${selectedFriend?._id === u._id ? "selected" : ""}`}
                    >
                      {renderUserAvatar(u, 52, true, false)}
                      <div className="tt-user-meta">
                        <div className="tt-user-top-line">
                          <h4>{u.name}</h4>
                          {lastMsg?.createdAt && (
                            <span className="tt-time-label">
                              {formatShortTime(lastMsg.createdAt)}
                            </span>
                          )}
                        </div>
                        <div className="tt-user-bottom-line">
                          <p className={unread > 0 ? "tt-unread-preview" : ""}>{previewText}</p>
                          {unread > 0 && <span className="tt-unread-badge">{unread}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="tt-empty-list">
                  <p>No messages yet</p>
                  <button type="button" onClick={() => navigate("/chat/find")} className="tt-pink-btn">
                    Find Friends
                  </button>
                </div>
              ))}

            {activeTab === "requests" &&
              (requestUsers.length > 0 ? (
                requestUsers.map((u) => (
                  <div key={u._id} className="tt-user-row">
                    <div
                      onClick={() => handleOpenFriendProfile(u._id)}
                      className="tt-user-click-area"
                    >
                      {renderUserAvatar(u, 52, true, false)}
                      <div className="tt-user-meta">
                        <h4>{u.name}</h4>
                        <p>{u.email}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAcceptFriend(u._id)}
                      className="tt-pink-btn"
                    >
                      Follow back
                    </button>
                  </div>
                ))
              ) : (
                <div className="tt-empty-list">
                  <p>No new friend requests</p>
                </div>
              ))}

            {activeTab === "all" &&
              (filteredFindUsers.length > 0 ? (
                filteredFindUsers.map((u) => {
                  const isFriend = myFriends.includes(u._id);
                  const isSent = u.friendRequests && u.friendRequests.includes(myId);
                  const isIncoming = myRequests.includes(u._id);

                  return (
                    <div key={u._id} className="tt-user-row">
                      <div
                        onClick={() => handleOpenFriendProfile(u._id)}
                        className="tt-user-click-area"
                      >
                        {renderUserAvatar(u, 52, true, false)}
                        <div className="tt-user-meta">
                          <h4>{u.name}</h4>
                          <p>{u.email}</p>
                        </div>
                      </div>
                      {isFriend ? (
                        <button
                          type="button"
                          onClick={() => handleSelectFriend(u)}
                          className="tt-ghost-btn"
                        >
                          Message
                        </button>
                      ) : isIncoming ? (
                        <button
                          type="button"
                          onClick={() => handleAcceptFriend(u._id)}
                          className="tt-pink-btn"
                        >
                          Accept
                        </button>
                      ) : isSent ? (
                        <span className="tt-sent-tag">Requested</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddFriend(u._id)}
                          className="tt-pink-btn"
                        >
                          Follow
                        </button>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="tt-empty-list">
                  <p>No users found</p>
                </div>
              ))}
          </div>
        </aside>

        <main className="tt-chat-room">
          {selectedFriend ? (
            <>
              <header className="tt-room-header">
                <button
                  type="button"
                  className="tt-icon-btn tt-mobile-back"
                  onClick={handleBackToInbox}
                  aria-label="Back to Inbox"
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                </button>

                <div
                  onClick={() => handleOpenFriendProfile(selectedFriend._id)}
                  className="tt-room-user"
                >
                  {renderUserAvatar(selectedFriend, 40, true, false)}
                  <div className="tt-room-user-info">
                    <h3>{selectedFriend.name}</h3>
                    <span className={isUserOnline(selectedFriend) ? "online" : ""}>
                      {isUserOnline(selectedFriend) ? "Active now" : "Offline"}
                    </span>
                  </div>
                </div>

                <div className="tt-room-actions">
                  <button
                    type="button"
                    className="tt-icon-btn tt-vc-btn"
                    onClick={startVideoCall}
                    title="Start Video Call"
                    aria-label="Start Video Call"
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="23 7 16 12 23 17 23 7" />
                      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="tt-icon-btn"
                    onClick={() => handleOpenFriendProfile(selectedFriend._id)}
                    title="Profile Info"
                    aria-label="Profile Info"
                  >
                    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <circle cx="12" cy="12" r="1" />
                      <circle cx="19" cy="12" r="1" />
                      <circle cx="5" cy="12" r="1" />
                    </svg>
                  </button>
                </div>
              </header>

              <div className="tt-messages-feed" ref={chatBoxRef}>
                <div className="tt-chat-intro">
                  {renderUserAvatar(selectedFriend, 74, false, false)}
                  <h4>{selectedFriend.name}</h4>
                  <p>{selectedFriend.email}</p>
                  <button
                    type="button"
                    className="tt-ghost-btn"
                    onClick={() => handleOpenFriendProfile(selectedFriend._id)}
                  >
                    View profile
                  </button>
                </div>

                {messages.map((m, idx) => {
                  const isMe = myId
                    ? m.senderId === myId || m.senderId === "__me__"
                    : m.senderId !== selectedFriend._id;
                  const nextMsg = messages[idx + 1];
                  const isLastInGroup = !nextMsg || nextMsg.senderId !== m.senderId;
                  const timeStr = formatShortTime(m.createdAt);
                  const imgSrc = m.tempPreview || `${url}/api/chat/image/${m._id}`;

                  return (
                    <div
                      key={m._id}
                      className={`tt-msg-row ${isMe ? "me" : "other"} ${
                        isLastInGroup ? "group-end" : ""
                      }`}
                    >
                      {!isMe && (
                        <div className="tt-msg-avatar-slot">
                          {isLastInGroup && renderUserAvatar(selectedFriend, 30, false, false)}
                        </div>
                      )}

                      <div className={`tt-bubble ${isMe ? "me" : "other"} ${m.isSending ? "sending" : ""}`}>
                        {(m.hasImage || m.tempPreview) && (
                          <img
                            src={imgSrc}
                            alt="Sent media"
                            className="tt-bubble-img"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                            onClick={() =>
                              !m.tempPreview && setPreviewFullImg(imgSrc)
                            }
                          />
                        )}
                        {m.text && <p className="tt-bubble-text">{m.text}</p>}
                        {isLastInGroup && (
                          <span className="tt-bubble-time">
                            {m.isSending ? "Sending..." : timeStr}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {showEmojiPicker && (
                <div className="tt-emoji-strip">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => sendMessageInstant(em)}
                      className="tt-emoji-btn"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {chatImagePreview && (
                <div className="tt-attachment-bar">
                  <img src={chatImagePreview} alt="Upload preview" />
                  <span>Ready to send photo</span>
                  <button type="button" onClick={() => setChatImage(null)}>
                    ✕
                  </button>
                </div>
              )}

              <form onSubmit={handleSend} className="tt-input-footer">
                <label className="tt-circle-action" aria-label="Attach photo">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files?.item(0)) setChatImage(e.target.files.item(0));
                    }}
                  />
                </label>

                <div className="tt-pill-input-wrap">
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Send a message..."
                    enterKeyHint="send"
                  />
                  <button
                    type="button"
                    className="tt-inline-emoji-toggle"
                    onClick={() => setShowEmojiPicker((prev) => !prev)}
                    aria-label="Toggle Quick Emojis"
                  >
                    😊
                  </button>
                </div>

                {(text.trim() || chatImage) && (
                  <button
                    type="submit"
                    className="tt-send-pill-btn"
                    disabled={sending}
                  >
                    {sending ? "..." : "Send"}
                  </button>
                )}
              </form>
            </>
          ) : (
            <div className="tt-empty-room">
              <div className="tt-empty-room-card">
                <div className="tt-empty-icon">💬</div>
                <h3>Your Messages</h3>
                <p>Select a friend from the inbox to start chatting or video calling.</p>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Full Image Preview Modal */}
      {previewFullImg && (
        <div
          className="tt-lightbox-overlay"
          onClick={() => setPreviewFullImg(null)}
        >
          <div
            className="tt-lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="tt-lightbox-close"
              onClick={() => setPreviewFullImg(null)}
              aria-label="Close image preview"
            >
              ✕
            </button>
            <img src={previewFullImg} alt="Full preview" />
          </div>
        </div>
      )}

      {/* Friend Profile Modal */}
      {showFriendModal && (
        <div
          className="tt-modal-overlay"
          onClick={() => setShowFriendModal(false)}
        >
          <div
            className="tt-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="tt-modal-close"
              onClick={() => setShowFriendModal(false)}
              aria-label="Close profile modal"
            >
              ✕
            </button>

            {loadingProfile ? (
              <p className="tt-modal-status">Loading profile...</p>
            ) : modalUser ? (
              <div className="tt-modal-body">
                {renderUserAvatar(modalUser, 84, true, false)}
                <h3>{modalUser.name || "User"}</h3>
                <p className="tt-modal-email">{modalUser.email || "-"}</p>
                <span
                  className={`tt-modal-presence ${
                    isUserOnline(modalUser) ? "online" : ""
                  }`}
                >
                  {isUserOnline(modalUser) ? "● Active now" : "○ Offline"}
                </span>

                {modalUser.bio && (
                  <p className="tt-modal-bio">{modalUser.bio}</p>
                )}

                <div className="tt-modal-actions">
                  {myFriends.includes(modalUser._id) ? (
                    <>
                      <button
                        type="button"
                        className="tt-pink-btn"
                        onClick={() => {
                          setShowFriendModal(false);
                          handleSelectFriend(modalUser);
                        }}
                      >
                        Message
                      </button>
                      <button
                        type="button"
                        className="tt-ghost-btn"
                        onClick={() => {
                          setShowFriendModal(false);
                          window.dispatchEvent(
                            new CustomEvent("ibridge:start-vc", {
                              detail: modalUser,
                            })
                          );
                        }}
                      >
                        Video Call
                      </button>
                    </>
                  ) : myRequests.includes(modalUser._id) ? (
                    <button
                      type="button"
                      className="tt-pink-btn"
                      onClick={() => {
                        handleAcceptFriend(modalUser._id);
                        setShowFriendModal(false);
                      }}
                    >
                      Accept Request
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="tt-pink-btn"
                      onClick={() => {
                        handleAddFriend(modalUser._id);
                        setShowFriendModal(false);
                      }}
                    >
                      Follow
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="tt-modal-status">Profile not found.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Chat;