import { useContext, useRef, useState } from "react";
import { AuthContext } from "../context/AuthContext.jsx";
import { updateProfilePicture } from "../services/authService.js";
import "./ProfilePhoto.css";

const maxFileSize = 2 * 1024 * 1024;
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Unable to read the selected image."));
      }
    };
    reader.onerror = () =>
      reject(reader.error || new Error("Unable to read the selected image."));
    reader.readAsDataURL(file);
  });

export default function ProfilePhoto({
  name,
  editable = false,
  className = "",
  avatarClassName = "",
}) {
  const { user, setUser } = useContext(AuthContext);
  const fileInput = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    if (!allowedTypes.includes(file.type)) {
      setError("Choose a JPEG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }
    if (file.size > maxFileSize) {
      setError("Profile pictures must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const result = await updateProfilePicture(dataUrl);
      if (!result.user) {
        throw new Error("The updated profile was not returned by the server.");
      }
      setUser(result.user);
    } catch (uploadError) {
      setError(
        uploadError.response?.data?.message ||
          uploadError.message ||
          "Unable to update your profile picture.",
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  return (
    <span className={`profile-photo-control ${className}`.trim()}>
      <span className={`profile-photo-avatar ${avatarClassName}`.trim()}>
        {user?.profilePicture ? (
          <img
            className="profile-photo-image"
            src={user.profilePicture}
            alt={`${name || "Your"} profile`}
          />
        ) : (
          (name || "?").trim().charAt(0).toUpperCase()
        )}
      </span>
      {editable && (
        <label className="profile-photo-change">
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Upload a profile picture"
            disabled={uploading}
            onChange={handleFileChange}
          />
          {uploading ? "Uploading..." : "Change photo"}
        </label>
      )}
      {error && (
        <span className="profile-photo-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
