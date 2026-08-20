import React, { useContext, useEffect, useRef, useState } from "react";
import "./ChatBox.css";
import assets from "../../assets/assets";
import { AppContext } from "../../context/AppContext";

import {
  arrayUnion,
  doc,
  getDoc,
  onSnapshot,
  updateDoc,
} from "firebase/firestore";

import { db } from "../../config/firebase";
import { toast } from "react-toastify";

const ChatBox = () => {
  const {
    userData,
    messagesId,
    chatUser,
    mesages,
    setMessages,
    setChatData,
    setChatUser,
    setShowRightSidebar,
  } = useContext(AppContext);

  const [input, setInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const fileInputRef = useRef(null);

  const createMessageId = () =>
    crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`;

  const sendMessage = async () => {
    if (!input.trim() || !messagesId || !userData?.id || !chatUser) {
      return;
    }

    try {
      const text = input.trim();
      const currentTime = Date.now();
      const messageId = createMessageId();

      await updateDoc(doc(db, "messages", messagesId), {
        messages: arrayUnion({
          sId: userData.id,
          messageId,
          text: text,
          type: "text",
          createdAt: new Date(),
        }),
      });

      await updateChatData(text, currentTime, messageId);

      setInput("");
    } catch (error) {
      console.error("Send message error:", error);

      toast.error(error.message || "Failed to send message");
    }
  };

  const updateChatData = async (lastMessage, currentTime, lastMessageId) => {
    const userIDs = [chatUser.rId, userData.id];

    for (const id of userIDs) {
      const userChatsRef = doc(db, "chats", id);

      const userChatsSnapshot = await getDoc(userChatsRef);

      if (!userChatsSnapshot.exists()) {
        continue;
      }

      const userChatData = userChatsSnapshot.data();

      const chatsData = Array.isArray(userChatData.chatsData)
        ? [...userChatData.chatsData]
        : [];

      const chatIndex = chatsData.findIndex(
        (chat) => chat.messageId === messagesId,
      );

      if (chatIndex === -1) {
        continue;
      }

      chatsData[chatIndex] = {
        ...chatsData[chatIndex],
        lastMessage,
        updatedAt: currentTime,
        lastMessageId,
        lastMessageSenderId: userData.id,
        messageStatus: id === userData.id ? "sent" : "delivered",
        messageSeen: false,
      };

      await updateDoc(userChatsRef, {
        chatsData,
      });
    }

    setChatData((prev) => {
      const updatedChats = prev.map((chat) => {
        if (chat.messageId === messagesId) {
          return {
            ...chat,
            lastMessage,
            updatedAt: currentTime,
            lastMessageId,
            lastMessageSenderId: userData.id,
            messageStatus: "sent",
          };
        }

        return chat;
      });

      return updatedChats.sort(
        (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
      );
    });

    setChatUser((prev) =>
      prev?.messageId === messagesId
        ? {
            ...prev,
            lastMessage,
            updatedAt: currentTime,
            lastMessageId,
            lastMessageSenderId: userData.id,
            messageStatus: "sent",
          }
        : prev,
    );
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must be less than 5 MB");
      return;
    }

    if (!messagesId || !userData?.id || !chatUser) {
      toast.error("Please select a chat first");
      return;
    }

    try {
      setUploading(true);

      const formData = new FormData();

      formData.append("file", file);

      formData.append(
        "upload_preset",
        import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET,
      );

      const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: "POST",
          body: formData,
        },
      );

      const data = await response.json();

      if (!response.ok) {
        console.error("Cloudinary error:", data);
        throw new Error(data?.error?.message || "Image upload failed");
      }

      const imageUrl = data.secure_url;
      const messageId = createMessageId();

      await updateDoc(doc(db, "messages", messagesId), {
        messages: arrayUnion({
          sId: userData.id,
          messageId,
          text: imageUrl,
          type: "image",
          createdAt: new Date(),
        }),
      });

      await updateChatData("📷 Image", Date.now(), messageId);

      toast.success("Image sent");
    } catch (error) {
      console.error("Image upload error:", error);

      toast.error(error.message || "Failed to upload image");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  useEffect(() => {
    if (!messagesId) {
      setMessages([]);
      return;
    }

    const messageRef = doc(db, "messages", messagesId);

    const unsubscribe = onSnapshot(
      messageRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setMessages([]);
          return;
        }

        const data = snapshot.data();

        const messages = Array.isArray(data.messages) ? data.messages : [];

        setMessages([...messages].reverse());
      },
      (error) => {
        console.error("Message listener error:", error);

        toast.error("Failed to load messages");
      },
    );

    return () => unsubscribe();
  }, [messagesId, setMessages]);

  useEffect(() => {
    if (!messagesId || !userData?.id || !chatUser?.rId) {
      return;
    }

    const markChatAsSeen = async () => {
      try {
        const chatIds = [userData.id, chatUser.rId];

        for (const id of chatIds) {
          const chatsRef = doc(db, "chats", id);
          const snapshot = await getDoc(chatsRef);

          if (!snapshot.exists()) {
            continue;
          }

          const data = snapshot.data();
          const chats = Array.isArray(data.chatsData)
            ? [...data.chatsData]
            : [];
          const chatIndex = chats.findIndex(
            (chat) => chat.messageId === messagesId,
          );

          if (chatIndex === -1) {
            continue;
          }

          const chat = chats[chatIndex];

          if (chat.lastMessageSenderId !== userData.id) {
            chats[chatIndex] = {
              ...chat,
              messageStatus: "seen",
              messageSeen: true,
            };

            await updateDoc(chatsRef, { chatsData: chats });
          }
        }
      } catch (error) {
        console.error("Mark messages as seen error:", error);
      }
    };

    markChatAsSeen();
  }, [messagesId, userData?.id, chatUser?.rId]);

  useEffect(() => {
    if (!showHelp) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowHelp(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [showHelp]);

  return chatUser ? (
    <div className="chat-box">
      <div className="chat-user">
        <img
          src={chatUser.userData?.avatar || assets.profile_img}
          alt="Open contact details"
          className="chat-user-avatar"
          onClick={() => setShowRightSidebar(true)}
        />

        <p
          className="chat-user-name"
          onClick={() => setShowRightSidebar(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              setShowRightSidebar(true);
            }
          }}
        >
          {chatUser.userData?.name || chatUser.userData?.username || "User"}

          <img src={assets.green_dot} alt="" />
        </p>

        <button
          type="button"
          className="help-button"
          onClick={() => setShowHelp(true)}
          aria-label="Open chat help"
        >
          <img src={assets.help_icon} className="help" alt="" />
        </button>
      </div>

      {showHelp && (
        <div
          className="help-overlay"
          role="presentation"
          onClick={() => setShowHelp(false)}
        >
          <section
            className="help-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chat-help-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="help-panel-header">
              <h2 id="chat-help-title">Chat help</h2>

              <button
                type="button"
                className="help-close"
                onClick={() => setShowHelp(false)}
                aria-label="Close chat help"
              >
                X
              </button>
            </div>

            <p className="help-intro">
              Stay connected with {chatUser.userData?.name || "your contact"}.
            </p>

            <ul className="help-list">
              <li>Type a message and press Enter to send it.</li>
              <li>Use the image button to share a photo up to 5 MB.</li>
              <li>Click a shared image to open it in a new tab.</li>
            </ul>
          </section>
        </div>
      )}

      <div className="chat-msg">
        {mesages?.map((message, index) => {
          const isSender = message.sId === userData?.id;

          return (
            <div key={index} className={isSender ? "s-msg" : "r-msg"}>
              {message.type === "image" ? (
                <img
                  className="chat-image"
                  src={message.text}
                  alt="Sent media"
                  onClick={() => window.open(message.text, "_blank")}
                />
              ) : (
                <p className="msg">{message.text}</p>
              )}

              <div>
                <img
                  src={
                    isSender
                      ? userData?.avatar || assets.profile_img
                      : chatUser.userData?.avatar || assets.profile_img
                  }
                  alt=""
                />

                <p>
                  {message.createdAt?.toDate
                    ? message.createdAt.toDate().toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : message.createdAt instanceof Date
                      ? message.createdAt.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : ""}

                  {isSender && (
                    <span
                      className={`message-status ${
                        message.messageId === chatUser.lastMessageId &&
                        chatUser.messageStatus === "seen"
                          ? "seen"
                          : ""
                      }`}
                    >
                      {message.messageId === chatUser.lastMessageId &&
                      chatUser.messageStatus !== "sent"
                        ? "✓✓"
                        : "✓"}
                    </span>
                  )}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="chat-input">
        <input
          type="text"
          placeholder="Send a message"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              sendMessage();
            }
          }}
        />

        <input
          ref={fileInputRef}
          type="file"
          id="image"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          hidden
          onChange={handleImageUpload}
        />

        <label
          htmlFor="image"
          className={`gallery-btn ${uploading ? "uploading" : ""}`}
        >
          <img src={assets.gallery_icon} alt="Gallery" />
        </label>

        <img
          onClick={sendMessage}
          src={assets.send_button}
          className="send-btn"
          alt="Send"
        />
      </div>

      {uploading && (
        <div className="uploading-message">
          <div className="upload-spinner"></div>
          <span>Uploading image...</span>
        </div>
      )}
    </div>
  ) : (
    <div className="chat-welcome">
      <img src={assets.logo_icon} alt="" />

      <p>Chat anytime, anywhere</p>
    </div>
  );
};

export default ChatBox;
