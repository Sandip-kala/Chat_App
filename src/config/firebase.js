import { initializeApp } from "firebase/app";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";

import { getFirestore, setDoc, doc } from "firebase/firestore";

import { getStorage } from "firebase/storage";

import { toast } from "react-toastify";

const firebaseConfig = {
  apiKey: "AIzaSyAVARVaOMWBCghKLrg2WavFVVduMzV-UMc",
  authDomain: "chat-app-52cb8.firebaseapp.com",
  projectId: "chat-app-52cb8",
  storageBucket: "chat-app-52cb8.firebasestorage.app",
  messagingSenderId: "845688825602",
  appId: "1:845688825602:web:109f8ed298d3bd9091841b",
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const signup = async (username, email, password) => {
  try {
    const res = await createUserWithEmailAndPassword(auth, email, password);

    const user = res.user;

    await setDoc(doc(db, "users", user.uid), {
      id: user.uid,
      username: username.toLowerCase(),
      email: email,
      name: "",
      avatar: "",
      bio: "Hey, There I'm using chat app",
      lastSeen: Date.now(),
    });

    await setDoc(doc(db, "chats", user.uid), {
      chatsData: [],
    });

    toast.success("Account created successfully!");
  } catch (error) {
    console.error("Signup error:", error);

    const message = error.code
      ? error.code.replace("auth/", "").replaceAll("-", " ")
      : "Something went wrong";

    toast.error(message);
  }
};

const login = async (email, password) => {
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    console.error("Login error:", error);

    const message = error.code
      ? error.code.replace("auth/", "").replaceAll("-", " ")
      : "Something went wrong";

    toast.error(message);
  }
};

const logout = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Logout error:", error);

    const message = error.code
      ? error.code.replace("auth/", "").replaceAll("-", " ")
      : "Something went wrong";

    toast.error(message);
  }
};

export { signup, login, logout, auth, db, storage };
