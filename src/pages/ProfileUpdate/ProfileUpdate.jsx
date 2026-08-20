import React, { useContext, useEffect, useState } from "react";
import "./ProfileUpdate.css";
import assets from "../../assets/assets";
import { uploadToCloudinary } from "../../lib/cloudinary";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db, auth } from "../../config/firebase";
import { toast } from "react-toastify";
import { onAuthStateChanged } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import { AppContext } from "../../context/AppContext";

const ProfileUpdate = () => {
  const navigate = useNavigate();

  const [image, setImage] = useState(null);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [uploading, setUploading] = useState(false);
  const [prevImage, setPrevImage] = useState("");

  const { setUserData } = useContext(AppContext);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        navigate("/");
        return;
      }

      try {
        const userRef = doc(db, "users", user.uid);
        const docSnap = await getDoc(userRef);

        if (docSnap.exists()) {
          const data = docSnap.data();

          setName(data.name || "");
          setBio(data.bio || "");
          setPrevImage(data.avatar || "");
        }
      } catch (error) {
        console.error("Error loading profile:", error);
        toast.error("Failed to load profile");
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];

    if (file) {
      setImage(file);
    }
  };

  const profileUpdate = async (event) => {
    event.preventDefault();

    if (!auth.currentUser) {
      toast.error("Please login first");
      return;
    }

    if (!name.trim()) {
      toast.error("Please enter your name");
      return;
    }

    if (!bio.trim()) {
      toast.error("Please enter your bio");
      return;
    }

    if (!image && !prevImage) {
      toast.error("Please upload a profile image");
      return;
    }

    try {
      setUploading(true);

      const user = auth.currentUser;

      let imageUrl = prevImage;

      if (image) {
        imageUrl = await uploadToCloudinary(image);
      }

      const userRef = doc(db, "users", user.uid);

      await updateDoc(userRef, {
        name: name.trim(),
        bio: bio.trim(),
        avatar: imageUrl,
      });

      const updatedSnap = await getDoc(userRef);

      if (updatedSnap.exists()) {
        setUserData(updatedSnap.data());
      }

      setPrevImage(imageUrl);
      setImage(null);

      toast.success("Profile updated successfully!");

      navigate("/chat");
    } catch (error) {
      console.error("Profile update error:", error);
      toast.error("Failed to update profile");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="profile">
      <div className="profile-container">
        <form onSubmit={profileUpdate}>
          <h3>Profile Details</h3>

          <label htmlFor="avatar">
            <input
              id="avatar"
              type="file"
              accept=".png,.jpeg,.jpg,.webp"
              onChange={handleImageChange}
              hidden
            />

            <img
              src={
                image
                  ? URL.createObjectURL(image)
                  : prevImage || assets.avatar_icon
              }
              alt="Profile"
            />

            <span>Upload profile image</span>
          </label>

          <input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <textarea
            placeholder="Write profile bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            required
          />

          <button type="submit" disabled={uploading}>
            {uploading ? "Uploading..." : "Save"}
          </button>
        </form>

        <img
          className="profile-pic"
          src={
            image ? URL.createObjectURL(image) : prevImage || assets.logo_icon
          }
          alt="Profile"
        />
      </div>
    </div>
  );
};

export default ProfileUpdate;
