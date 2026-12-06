import React, { useEffect, useState } from "react";

const resolveAvatarSrc = (user, baseUrl, bustKey) => {
  const cleanBase = String(baseUrl || "").trim().replace(/\/+$/, "");
  const userId = user?._id || user?.id || "";
  const query = bustKey ? `?v=${encodeURIComponent(bustKey)}` : "";

  if (userId) {
    return `${cleanBase}/api/user/avatar/${userId}${query}`;
  }

  const raw = String(user?.avatar || "").trim();
  if (!raw || raw.startsWith("db-buffer:")) return "";
  if (/^https?:\/\//i.test(raw)) return raw;

  return `${cleanBase}/images/${raw.replace(/^\/+/, "")}`;
};

const getInitials = (name) => {
  const clean = String(name || "U").trim();
  if (!clean) return "U";
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
};

const UserAvatar = ({
  user,
  baseUrl = "",
  size = 46,
  className = "",
  style = {},
  bustKey = "",
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const src = resolveAvatarSrc(user, baseUrl, bustKey);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const showImage = Boolean(src) && !imgFailed;
  const label = user?.name || user?.userName || user?.email || "User";

  return (
    <div
      className={className}
      style={{
        position: "relative",
        width: `${size}px`,
        height: `${size}px`,
        minWidth: `${size}px`,
        minHeight: `${size}px`,
        borderRadius: "50%",
        overflow: "hidden",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(30, 41, 59, 0.9)",
        color: "#e2e8f0",
        fontSize: `${Math.max(11, Math.round(size * 0.34))}px`,
        fontWeight: 700,
        userSelect: "none",
        ...style,
      }}
    >
      <span>{getInitials(label)}</span>

      {showImage && (
        <img
          src={src}
          alt={label}
          onError={() => setImgFailed(true)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
          }}
        />
      )}
    </div>
  );
};

export default UserAvatar;