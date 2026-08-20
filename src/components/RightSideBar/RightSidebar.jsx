import React, { useContext, useEffect, useState } from "react";
import "./RightSidebar.css";
import assets from "../../assets/assets";
import { logout } from "../../config/firebase";
import { AppContext } from "../../context/AppContext";

const RightSidebar = () => {
  const { chatUser, mesages, setShowRightSidebar } = useContext(AppContext);
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [previewImage, setPreviewImage] = useState(null);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!previewImage) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setPreviewImage(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [previewImage]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const getTimestamp = (value) => {
    if (value?.toDate) {
      return value.toDate().getTime();
    }

    return typeof value === "number" ? value : new Date(value).getTime();
  };

  const formatLastSeen = (lastSeen) => {
    if (!lastSeen) {
      return "Last seen unavailable";
    }

    const lastSeenTimestamp = getTimestamp(lastSeen);

    if (!Number.isFinite(lastSeenTimestamp)) {
      return "Last seen unavailable";
    }

    const diff = currentTime - lastSeenTimestamp;
    if (diff < 60000) {
      return "Online";
    }

    const minutes = Math.floor(diff / 60000);

    if (minutes < 60) {
      return `Last seen ${minutes} minute${minutes !== 1 ? "s" : ""} ago`;
    }

    const hours = Math.floor(minutes / 60);

    if (hours < 24) {
      return `Last seen ${hours} hour${hours !== 1 ? "s" : ""} ago`;
    }

    return `Last seen ${new Date(lastSeenTimestamp).toLocaleDateString()}`;
  };

  // No contact selected
  if (!chatUser) {
    return (
      <div className="rs">
        <div className="rs-empty">
          <div className="rs-empty-icon">💬</div>

          <h3>Select a contact</h3>

          <p>
            Select a contact from the left sidebar to view their information.
          </p>
        </div>

        <button className="logoutbutton" onClick={handleLogout}>
          Logout
        </button>
      </div>
    );
  }

  const contact = chatUser.userData;

  const contactLastSeen = contact?.lastSeen
    ? getTimestamp(contact.lastSeen)
    : 0;
  const recentChatActivity = chatUser?.updatedAt
    ? getTimestamp(chatUser.updatedAt)
    : 0;
  const latestActivity = Math.max(contactLastSeen, recentChatActivity);
  const chatMedia = (mesages || [])
    .filter((message) => message.type === "image" && message.text)
    .map((message) => message.text);

  const isOnline = contactLastSeen > 0 && currentTime - contactLastSeen < 60000;

  return (
    <div className="rs">
      <button
        type="button"
        className="rs-close"
        onClick={() => setShowRightSidebar(false)}
        aria-label="Close contact details"
      >
        X
      </button>

      {/* Profile */}
      <div className="rs-profile">
        <div className="rs-avatar-wrapper">
          <button
            type="button"
            className="profile-image-trigger"
            onClick={() =>
              setPreviewImage(contact?.avatar || assets.profile_img)
            }
            aria-label={`View ${contact?.name || "User"} profile image`}
          >
            <img
              src={contact?.avatar || assets.profile_img}
              className="rs-profile-img"
              alt=""
            />
          </button>

          <span
            className={`status-dot ${isOnline ? "online" : "offline"}`}
          ></span>
        </div>

        <h3>{contact?.name || contact?.username || "Unknown User"}</h3>

        <span className="rs-username">@{contact?.username || "user"}</span>

        <p className="rs-status">{formatLastSeen(latestActivity)}</p>

        <p className="rs-bio">
          {contact?.bio || "Hey there! I'm using Chat App."}
        </p>
      </div>

      {previewImage && (
        <div
          className="profile-image-overlay"
          role="presentation"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="profile-image-preview"
            role="dialog"
            aria-modal="true"
            aria-label="Full-size shared image"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="profile-image-close"
              onClick={() => setPreviewImage(null)}
              aria-label="Close full-size image"
            >
              X
            </button>

            <img src={previewImage} alt="Full-size shared image" />
          </div>
        </div>
      )}

      <hr />

      {/* Media */}
      <div className="rs-media">
        <div className="rs-media-header">
          <p>Media</p>

          <span>{chatMedia.length}</span>
        </div>

        <div className="rs-media-grid">
          {chatMedia.length > 0 ? (
            chatMedia.map((media, index) => (
              <img
                key={index}
                src={media}
                alt={`Media ${index + 1}`}
                onClick={() => setPreviewImage(media)}
              />
            ))
          ) : (
            <p className="rs-no-media">No media shared</p>
          )}
        </div>
      </div>

      {/* Chat information */}
      <div className="rs-info">
        <div className="info-item">
          <span>Chat started</span>

          <p>
            {chatUser?.updatedAt
              ? new Date(chatUser.updatedAt).toLocaleDateString()
              : "Unknown"}
          </p>
        </div>

        <div className="info-item">
          <span>Last message</span>

          <p>{chatUser?.lastMessage || "No messages yet"}</p>
        </div>
      </div>

      {/* Logout */}
      <button className="rs-logout" onClick={handleLogout}>
        Logout
      </button>
    </div>
  );
};

export default RightSidebar;
