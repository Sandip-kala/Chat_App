const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

export const uploadToCloudinary = async (file) => {
  const formData = new FormData();

  const timestamp = Math.floor(Date.now() / 1000);

  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);
  formData.append("timestamp", timestamp);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    },
  );

  if (!response.ok) {
    const errorData = await response.json();
    console.error("Cloudinary error:", errorData);
    throw new Error("Cloudinary upload failed");
  }

  const data = await response.json();

  return data.secure_url;
};
