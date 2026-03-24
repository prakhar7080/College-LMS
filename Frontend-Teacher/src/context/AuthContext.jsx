import { createContext, useContext, useEffect, useState } from "react";
import API from "../api/axiosInstance.js";

const AuthContext = createContext(undefined);
AuthContext.displayName = "AuthContext";

const getStoredToken = () => localStorage.getItem("token");

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const syncUser = async () => {
    try {
      const res = await API.get("/auth/me");
      setUser(res.data.user);
    } catch {
      localStorage.removeItem("token");
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!getStoredToken()) {
      setLoading(false);
      return;
    }
    syncUser();
  }, []);

  const persistSession = (payload) => {
    if (payload?.token) {
      localStorage.setItem("token", payload.token);
    }
    setUser(payload?.user ?? null);
    return payload;
  };

  const login = async (email, password) => {
    const res = await API.post("/auth/login", { email, password });
    return persistSession(res.data);
  };

  const register = async (name, email, password, role = "teacher", phone = "") => {
    const res = await API.post("/auth/register", { name, email, password, role, phone });
    // Registration doesn't return token yet (need OTP verification), so return full response
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
  };

  const updateProfile = async (payload) => {
    const res = await API.patch("/auth/me", payload);
    setUser(res.data.user);
    return res.data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        isAuthenticated: Boolean(user),
        refreshUser: syncUser,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
};

