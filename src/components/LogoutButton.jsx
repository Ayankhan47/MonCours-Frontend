import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

const LogoutButton = ({ children = "Logout", className = "" }) => {
  const { user, logout } = useContext(AuthContext);

  const handleLogout = async () => {
    try {
      await logout();
      alert("Logged out successfully");
    } catch (error) {
      alert("Unable to logout");
    }
  };

  if (!user) return null;

  return (
    <button className={className} onClick={handleLogout}>
      {children}
    </button>
  );
};

export default LogoutButton;