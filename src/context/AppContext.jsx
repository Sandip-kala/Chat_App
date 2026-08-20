import { doc, getDoc, onSnapshot, updateDoc } from "firebase/firestore";

import { createContext, useCallback, useEffect, useRef, useState } from "react";

import { auth, db } from "../config/firebase";
import { useNavigate } from "react-router-dom";

export const AppContext = createContext();

const AppContextProvider = ({ children }) => {
  const navigate = useNavigate();

  const [userData, setUserData] = useState(null);
  const [chatData, setChatData] = useState([]);
  const [messagesId, setMessagesId] = useState(null);
  const [mesages, setMessages] = useState([]);
  const [chatUser, setChatUser] = useState(null);
  const [showRightSidebar, setShowRightSidebar] = useState(false);

  const userCacheRef = useRef(new Map());
  const chatRequestRef = useRef(0);

  const lastSeenWriteRef = useRef(0);

  const loadUserData = useCallback(
    async (uid) => {
      try {
        const userRef = doc(db, "users", uid);

        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          console.log("User document does not exist");
          return;
        }

        const data = userSnap.data();

        setUserData(data);

        if (data?.id) {
          userCacheRef.current.set(data.id, data);
        }

        if (window.location.pathname === "/profile") {
          return;
        }

        if (data.avatar && data.name) {
          navigate("/chat", {
            replace: true,
          });
        } else {
          navigate("/profile", {
            replace: true,
          });
        }
      } catch (error) {
        console.error("Load user data error:", error);

        if (error.code === "resource-exhausted") {
          console.warn("Firestore quota exceeded while loading user data.");
        }
      }
    },
    [navigate],
  );

  useEffect(() => {
    if (!userData?.id) return;
    if (!auth.currentUser) return;

    const userRef = doc(db, "users", userData.id);

    let quotaExceeded = false;

    const MIN_WRITE_INTERVAL_MS = 60000;

    const updateLastSeen = async () => {
      try {
        if (!auth.currentUser) return;
        if (quotaExceeded) return;

        const now = Date.now();

        if (now - lastSeenWriteRef.current < MIN_WRITE_INTERVAL_MS) {
          return;
        }

        lastSeenWriteRef.current = now;

        await updateDoc(userRef, {
          lastSeen: now,
        });
      } catch (error) {
        if (error.code === "resource-exhausted") {
          console.warn("Firestore quota exceeded. Last seen updates paused.");

          quotaExceeded = true;
          return;
        }

        console.error("Last seen update error:", error);
      }
    };

    updateLastSeen();

    const interval = setInterval(updateLastSeen, 120000);

    return () => {
      clearInterval(interval);
    };
  }, [userData?.id]);

  useEffect(() => {
    if (!userData?.id) {
      setChatData([]);
      return;
    }

    const chatRef = doc(db, "chats", userData.id);

    const unsubscribe = onSnapshot(
      chatRef,
      async (snapshot) => {
        const requestId = ++chatRequestRef.current;

        try {
          if (!snapshot.exists()) {
            console.log("Chat document does not exist");

            setChatData([]);
            return;
          }

          const data = snapshot.data();

          const chats = Array.isArray(data.chatsData) ? data.chatsData : [];

          if (chats.length === 0) {
            setChatData([]);
            return;
          }
          const uniqueChats = [];
          const seenUsers = new Set();

          for (const chat of chats) {
            if (!chat?.rId) continue;

            if (seenUsers.has(chat.rId)) {
              continue;
            }

            seenUsers.add(chat.rId);

            uniqueChats.push(chat);
          }

          const tempData = await Promise.all(
            uniqueChats.map(async (chat) => {
              try {
                let receiverData = userCacheRef.current.get(chat.rId);

                if (!receiverData) {
                  const userRef = doc(db, "users", chat.rId);

                  const userSnap = await getDoc(userRef);

                  if (!userSnap.exists()) {
                    return null;
                  }

                  receiverData = userSnap.data();

                  userCacheRef.current.set(chat.rId, receiverData);
                }
                return {
                  ...chat,
                  userData: receiverData,
                };
              } catch (error) {
                console.error("Error loading contact:", error);

                return null;
              }
            }),
          );

          if (requestId !== chatRequestRef.current) {
            console.log("Ignoring old chat snapshot");

            return;
          }
          const validChats = tempData.filter(Boolean);

          validChats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          setChatData(validChats);
          setChatUser((currentChat) => {
            if (!currentChat) {
              return currentChat;
            }

            return (
              validChats.find(
                (chat) => chat.messageId === currentChat.messageId,
              ) || currentChat
            );
          });
        } catch (error) {
          console.error("Chat processing error:", error);
        }
      },
      (error) => {
        console.error("Firestore chat listener error:", error);

        if (error.code === "resource-exhausted") {
          console.warn("Firestore quota exceeded.");
        }
      },
    );

    return () => {
      unsubscribe();
    };
  }, [userData?.id]);

  const value = {
    userData,
    setUserData,

    chatData,
    setChatData,

    loadUserData,

    mesages,
    setMessages,

    messagesId,
    setMessagesId,

    chatUser,
    setChatUser,

    showRightSidebar,
    setShowRightSidebar,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export default AppContextProvider;
