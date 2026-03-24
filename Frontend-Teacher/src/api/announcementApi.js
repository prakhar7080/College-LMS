import API from "./axiosInstance";

// Create announcement for a batch
export const createAnnouncement = async (batchId, data) => {
  const res = await API.post(`/announcements/batch/${batchId}`, data);
  return res.data;
};

// Get all announcements for a batch
export const getBatchAnnouncements = async (batchId) => {
  const res = await API.get(`/announcements/batch/${batchId}`);
  return res.data;
};

// Update announcement
export const updateAnnouncement = async (announcementId, data) => {
  const res = await API.put(`/announcements/${announcementId}`, data);
  return res.data;
};

// Delete announcement
export const deleteAnnouncement = async (announcementId) => {
  const res = await API.delete(`/announcements/${announcementId}`);
  return res.data;
};





