import API from "./axiosInstance";

// Get all announcements for a batch
export const getBatchAnnouncements = async (batchId) => {
  const res = await API.get(`/announcements/batch/${batchId}`);
  return res.data;
};





