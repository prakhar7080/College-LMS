import API from "./axiosInstance.js";

export const login = (email, password) => API.post("/auth/login", { email, password });
export const register = (name, email, password, role = "teacher", phone = "") =>
  API.post("/auth/register", { name, email, password, role, phone });
export const verifyOTP = (userId, otp) => API.post("/auth/verify-otp", { userId, otp });
export const resendOTP = (userId) => API.post("/auth/resend-otp", { userId });
export const getCurrentUser = () => API.get("/auth/me");
export const updateProfile = (data) => API.patch("/auth/me", data);
export const changePassword = (currentPassword, newPassword) => 
  API.post("/auth/change-password", { currentPassword, newPassword });





