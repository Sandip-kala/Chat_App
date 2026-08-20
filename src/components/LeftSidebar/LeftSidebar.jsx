import React, { useContext, useState } from "react";
import "./LeftSidebar.css";
import assets from "../../assets/assets";
import { Link, useNavigate } from "react-router-dom";

import {
  arrayUnion,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";

import { db, logout } from "../../config/firebase";
import { AppContext } from "../../context/AppContext";
import { toast } from "react-toastify";

const LeftSidebar = () => {
  const navigate = useNavigate();

  const { userData, chatData, setChatUser, setMessagesId } =
    useContext(AppContext);

  const [user, setUser] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searching, setSearching] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const inputHandler = async (e) => {
    const input = e.target.value.trim();

    if (!input) {
      setShowSearch(false);
      setUser(null);
      setSearching(false);
      return;
    }

    try {
      setShowSearch(true);
      setSearching(true);
      setUser(null);

      const userRef = collection(db, "users");

      const q = query(userRef, where("username", "==", input.toLowerCase()));

      const querySnap = await getDocs(q);

      if (querySnap.empty) {
        setUser(null);
        setSearching(false);
        return;
      }

      const foundUser = querySnap.docs[0].data();
      if (foundUser.id === userData?.id) {
        setUser(null);
        setSearching(false);

        toast.info("You cannot add yourself");

        return;
      }
      const alreadyExists = (chatData || []).some(
        (chat) => chat.rId === foundUser.id,
      );

      if (alreadyExists) {
        setUser(null);

        toast.info("Chat already exists");
      } else {
        setUser(foundUser);
      }

      setSearching(false);
    } catch (error) {
      console.error("Search error:", error);

      setUser(null);
      setSearching(false);

      toast.error("Failed to search user");
    }
  };

  const addChat = async () => {
    if (!user || !userData) {
      toast.error("Unable to add chat");
      return;
    }

    try {
      const messagesRef = collection(db, "messages");

      const newMessageRef = doc(messagesRef);

      await setDoc(newMessageRef, {
        createdAt: serverTimestamp(),
        messages: [],
      });
      await setDoc(
        doc(db, "chats", user.id),
        {
          chatsData: arrayUnion({
            messageId: newMessageRef.id,
            lastMessage: "",
            rId: userData.id,
            updatedAt: Date.now(),
            messageSeen: true,
          }),
        },
        {
          merge: true,
        },
      );

      await setDoc(
        doc(db, "chats", userData.id),
        {
          chatsData: arrayUnion({
            messageId: newMessageRef.id,
            lastMessage: "",
            rId: user.id,
            updatedAt: Date.now(),
            messageSeen: true,
          }),
        },
        {
          merge: true,
        },
      );

      toast.success("Chat added successfully!");
      setUser(null);
      setShowSearch(false);
    } catch (error) {
      console.error("Add chat error:", error);

      toast.error(error.message || "Failed to add chat");
    }
  };

  const selectChat = (chat) => {
    if (!chat) return;

    console.log("Selected chat:", chat);

    setMessagesId(chat.messageId);

    setChatUser(chat);
  };

  const handleLogout = async () => {
    try {
      setShowMenu(false);
      await logout();

      navigate("/", {
        replace: true,
      });
    } catch (error) {
      console.error("Logout error:", error);

      toast.error("Logout failed");
    }
  };

  return (
    <div className="ls">

      <div className="ls-top">
        <div className="ls-nav">
          <img src={assets.logo} className="logo" alt="Logo" />

          <div className="menu">
            <button
              type="button"
              className="menu-button"
              onClick={() => setShowMenu((visible) => !visible)}
              aria-label="Open menu"
            >
              <img src={assets.menu_icon} alt="" />
            </button>

            <div className={`sub-menu ${showMenu ? "show" : ""}`}>
              <Link to="/profile">Edit Profile</Link>

              <hr />

              <button
                type="button"
                className="logout-menu-button"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          </div>
        </div>

        <div className="ls-search">
          <img src={assets.search_icon} alt="Search" />

          <input
            onChange={inputHandler}
            type="text"
            placeholder="Search here"
          />
        </div>
      </div>

      <div className="ls-list">
        {showSearch ? (
          searching ? (
            <p className="no-user">Searching...</p>
          ) : user ? (
            <div onClick={addChat} className="friends add-user">
              <img
                src={user.avatar || assets.profile_img}
                alt={user.name || user.username || "User"}
              />

              <div>
                <p>{user.name || user.username}</p>

                <span>Click to start chat</span>
              </div>
            </div>
          ) : (
            <p className="no-user">User not found</p>
          )
        ) : chatData && chatData.length > 0 ? (

          chatData.map((chat, index) => (
            <div
              key={chat.messageId || index}
              onClick={() => selectChat(chat)}
              className="friends"
            >
              <img
                src={chat.userData?.avatar || assets.profile_img}
                alt={chat.userData?.name || chat.userData?.username || "User"}
              />

              <div>
                <p>
                  {chat.userData?.name || chat.userData?.username || "User"}
                </p>

                <span>
                  {chat.lastMessage ? chat.lastMessage : "No messages yet"}
                </span>
              </div>
            </div>
          ))
        ) : (
          <p className="no-user">No contacts yet</p>
        )}
      </div>
    </div>
  );
};

export default LeftSidebar;
