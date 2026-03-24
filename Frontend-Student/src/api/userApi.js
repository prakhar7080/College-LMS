import API from "./axiosInstance";

// Get user profile statistics
export const fetchProfileStats = async () => {
  const res = await API.get("/auth/stats");
  return res.data;
};

// Change user password
export const changePassword = async ({ currentPassword, newPassword }) => {
  const res = await API.post("/auth/change-password", {
    currentPassword,
    newPassword,
  });
  return res.data;
};

// Delete user account
export const deleteAccount = async (confirmation) => {
  const res = await API.delete("/auth/me", {
    data: { confirmation },
  });
  return res.data;
};





