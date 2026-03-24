import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { Edit, Check, X, BookOpen, Lock, Eye, EyeOff, Trash2, AlertTriangle, Award, TrendingUp } from "lucide-react";
import { toast } from "react-toastify";
import { fetchProfileStats, changePassword, deleteAccount } from "../api/userApi.js";
import Loader from "../components/Loader.jsx";

const Profile = () => {
  const navigate = useNavigate();
  const { user, updateProfile, logout } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [email] = useState(user?.email || "");
  const [summary, setSummary] = useState(user?.summary || "");
  const [rollNumber, setRollNumber] = useState(user?.rollNumber || "");
  const [admissionNumber, setAdmissionNumber] = useState(user?.admissionNumber || "");
  const [department, setDepartment] = useState(user?.department || "");
  const [year, setYear] = useState(user?.year || "");
  const [section, setSection] = useState(user?.section || "");
  const [skills, setSkills] = useState(user?.skills?.join(", ") || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [isEditingName, setIsEditingName] = useState(false);
  const [saving, setSaving] = useState(false);

  const [stats, setStats] = useState({
    batchCount: 0,
    totalQuizzes: 0,
    passedQuizzes: 0,
    avgQuizScore: 0,
    learningStreakDays: 0
  });
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    setName(user?.name || "");
    setSummary(user?.summary || "");
    setRollNumber(user?.rollNumber || "");
    setAdmissionNumber(user?.admissionNumber || "");
    setDepartment(user?.department || "");
    setYear(user?.year || "");
    setSection(user?.section || "");
    setSkills(user?.skills?.join(", ") || "");
    setPhone(user?.phone || "");
  }, [user]);

  useEffect(() => {
    const loadStats = async () => {
      if (!user) return;
      try {
        setStatsLoading(true);
        setStatsError("");
        const response = await fetchProfileStats();
        const statsData = response.stats || response;
        setStats({
          batchCount: statsData.batchCount ?? 0,
          totalQuizzes: statsData.totalQuizzes ?? 0,
          passedQuizzes: statsData.passedQuizzes ?? 0,
          avgQuizScore: statsData.avgQuizScore ?? 0,
          learningStreakDays: statsData.learningStreakDays ?? 0,
          upcomingAssignments: statsData.upcomingAssignments ?? 0,
          recentGrades: statsData.recentGrades || []
        });
      } catch (error) {
        console.error("Failed to load stats:", error);
        setStatsError("Unable to load stats right now.");
      } finally {
        setStatsLoading(false);
      }
    };

    loadStats();
  }, [user]);

  const initials = useMemo(() => {
    if (!name) return "S";
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }, [name]);

  const persistProfile = async (payload) => {
    try {
      setSaving(true);
      await updateProfile(payload);
      toast.success("Profile updated successfully");
      setIsEditingName(false);
    } catch (error) {
      console.error("Profile update failed:", error);
      toast.error(error.response?.data?.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleNameSave = async () => {
    await persistProfile({ 
      name, 
      summary,
      rollNumber,
      admissionNumber,
      department,
      year,
      section,
      skills: skills.split(",").map(s => s.trim()).filter(s => s),
      phone
    });
  };

  const handleSaveProfile = async () => {
    await persistProfile({ 
      name, 
      summary,
      rollNumber,
      admissionNumber,
      department,
      year,
      section,
      skills: skills.split(",").map(s => s.trim()).filter(s => s),
      phone
    });
  };

  const DELETE_KEYWORD = "Delete";

  const openDeleteModal = () => {
    setDeleteConfirmation("");
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    if (deleteLoading) return;
    setShowDeleteModal(false);
    setDeleteConfirmation("");
  };

  const handleDeleteAccount = async (e) => {
    e?.preventDefault?.();
    if (deleteConfirmation.trim() !== DELETE_KEYWORD) {
      toast.error(`Please type "${DELETE_KEYWORD}" to confirm deletion.`);
      return;
    }

    try {
      setDeleteLoading(true);
      await deleteAccount(deleteConfirmation.trim());
      toast.success("Account deleted successfully. Sorry to see you go!");
      closeDeleteModal();
      logout();
      navigate("/register", { replace: true });
    } catch (error) {
      console.error("Delete account failed:", error);
      toast.error(error.response?.data?.message || "Failed to delete account");
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <header>
          <p className="text-sm uppercase tracking-widest text-emerald-600 font-semibold">Profile</p>
          <h1 className="text-4xl font-extrabold mt-2 text-gray-900">Your Learning Hub</h1>
          <p className="text-gray-500 mt-2">
            Manage your profile and track your learning progress.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column - Profile Info */}
          <section className="space-y-8">
            <div className="bg-white border border-gray-200 shadow-lg rounded-2xl p-6">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full bg-emerald-100 border-2 border-emerald-500 flex items-center justify-center text-3xl font-bold text-emerald-600">
                  {initials}
                </div>
                <div>
                  <p className="text-sm text-gray-500">Logged in as</p>
                  <p className="text-2xl font-semibold text-gray-900">{user?.name || "Student"}</p>
                  <p className="text-gray-500">{email}</p>
                  <span className="inline-block mt-1 px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-700 rounded-full">
                    Student
                  </span>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <div>
                  <label className="text-sm text-gray-600 mb-1 block">Display Name</label>
                  <div className="flex items-center gap-3">
                    {isEditingName ? (
                      <>
                        <input
                          className="flex-1 bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 text-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                        <button
                          className="p-2 bg-green-100 border border-green-400 rounded-lg text-green-600 hover:bg-green-200 transition"
                          onClick={handleNameSave}
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          className="p-2 bg-red-100 border border-red-400 rounded-lg text-red-600 hover:bg-red-200 transition"
                          onClick={() => {
                            setName(user?.name || "");
                            setIsEditingName(false);
                          }}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="text-lg font-medium flex-1 text-gray-900">{name || "Student"}</p>
                        <button
                          className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-600 hover:text-emerald-800 transition"
                          onClick={() => setIsEditingName(true)}
                        >
                          <Edit className="w-4 h-4" /> Edit
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-sm text-gray-600 mb-1 block">Bio</label>
                  <textarea
                    className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-3 text-gray-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none resize-none"
                    rows={4}
                    placeholder="Tell us about your learning goals..."
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-gray-600 mb-1 block">Roll Number</label>
                    <input
                      type="text"
                      className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 text-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="Enter roll number"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm text-gray-600 mb-1 block">Admission Number</label>
                    <input
                      type="text"
                      className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 text-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="Enter admission number"
                      value={admissionNumber}
                      onChange={(e) => setAdmissionNumber(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-gray-600 mb-1 block">Department</label>
                    <input
                      type="text"
                      className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 text-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="e.g., Computer Science"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm text-gray-600 mb-1 block">Year</label>
                    <select
                      className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 text-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                    >
                      <option value="">Select Year</option>
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                      <option value="5th Year">5th Year</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-gray-600 mb-1 block">Section</label>
                    <input
                      type="text"
                      className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 text-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="e.g., A, B, C"
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm text-gray-600 mb-1 block">Phone Number (Optional)</label>
                    <input
                      type="tel"
                      className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 text-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="Enter phone number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm text-gray-600 mb-1 block">Skills (comma-separated)</label>
                  <input
                    type="text"
                    className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2 text-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                    placeholder="e.g., JavaScript, React, Node.js"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                  />
                  <p className="text-xs text-gray-500 mt-1">Separate multiple skills with commas</p>
                </div>

                <button
                  className="mt-2 inline-flex items-center justify-center px-6 py-3 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg transition disabled:opacity-60"
                  onClick={handleSaveProfile}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </section>

          {/* Right Column - Stats & Security */}
          <section className="space-y-8">
            <div className="bg-white border border-gray-200 shadow-lg rounded-2xl p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="text-sm uppercase tracking-widest text-emerald-600 font-semibold">
                    Learning Statistics
                  </p>
                  <h2 className="text-2xl font-bold mt-1 text-gray-900">Your Progress</h2>
                </div>
                <TrendingUp className="w-6 h-6 text-emerald-600" />
              </div>

              {statsLoading ? (
                <Loader size="small" />
              ) : statsError ? (
                <p className="text-red-500 text-sm">{statsError}</p>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <BookOpen className="w-5 h-5 text-emerald-600" />
                      <p className="text-sm text-gray-600">Batches Joined</p>
                    </div>
                    <p className="text-3xl font-extrabold text-emerald-600">
                      {stats.batchCount}
                    </p>
                  </div>
                  <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Award className="w-5 h-5 text-blue-600" />
                      <p className="text-sm text-gray-600">Avg Quiz Score</p>
                    </div>
                    <p className="text-3xl font-extrabold text-blue-600">
                      {stats.avgQuizScore}%
                    </p>
                  </div>
                  <div className="bg-purple-50 border border-purple-100 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp className="w-5 h-5 text-purple-600" />
                      <p className="text-sm text-gray-600">Quizzes Passed</p>
                    </div>
                    <p className="text-3xl font-extrabold text-purple-600">
                      {stats.passedQuizzes}/{stats.totalQuizzes}
                    </p>
                  </div>
                  <div className="bg-orange-50 border border-orange-100 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Award className="w-5 h-5 text-orange-600" />
                      <p className="text-sm text-gray-600">Active Days</p>
                    </div>
                    <p className="text-3xl font-extrabold text-orange-600">
                      {stats.learningStreakDays}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white border border-gray-200 shadow-lg rounded-2xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm uppercase tracking-widest text-emerald-600 font-semibold">
                    Security
                  </p>
                  <h2 className="text-2xl font-bold mt-1 text-gray-900">Password & Account</h2>
                </div>
                <Lock className="w-6 h-6 text-emerald-600" />
              </div>

              <p className="text-gray-500">
                Keep your account secure by updating your password regularly.
              </p>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => setShowPasswordModal(true)}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-600 hover:text-emerald-800 transition"
                >
                  <Lock className="w-4 h-4" />
                  Change Password
                </button>
              </div>

              <div className="mt-6 border border-red-200 bg-red-50 rounded-xl p-4">
                <div className="flex items-center gap-3 text-red-700">
                  <Trash2 className="w-5 h-5" />
                  <div>
                    <p className="font-semibold">Delete Account</p>
                    <p className="text-sm text-red-600">
                      Permanently remove your account and learning data. This cannot be undone.
                    </p>
                  </div>
                </div>
                <button
                  onClick={openDeleteModal}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-red-600 hover:text-red-800 transition"
                >
                  <AlertTriangle className="w-4 h-4" />
                  Delete Account
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl shadow-2xl p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm uppercase tracking-widest text-emerald-600 font-semibold">
                  Security
                </p>
                <h2 className="text-2xl font-bold mt-1 text-gray-900">Change Password</h2>
              </div>
              <button
                onClick={() => setShowPasswordModal(false)}
                className="text-gray-400 hover:text-gray-700 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (passwordForm.newPassword !== passwordForm.confirmPassword) {
                  toast.error("New passwords do not match");
                  return;
                }
                try {
                  setPasswordSaving(true);
                  await changePassword({
                    currentPassword: passwordForm.currentPassword,
                    newPassword: passwordForm.newPassword,
                  });
                  toast.success("Password updated successfully");
                  setPasswordForm({
                    currentPassword: "",
                    newPassword: "",
                    confirmPassword: "",
                  });
                  setShowPasswordModal(false);
                } catch (error) {
                  toast.error(
                    error.response?.data?.message || "Failed to change password"
                  );
                } finally {
                  setPasswordSaving(false);
                }
              }}
            >
              {[
                { label: "Current Password", name: "currentPassword", showKey: "current" },
                { label: "New Password", name: "newPassword", showKey: "new" },
                { label: "Confirm New Password", name: "confirmPassword", showKey: "confirm" },
              ].map((field) => (
                <div key={field.name}>
                  <label className="text-sm text-gray-600 mb-1 block">{field.label}</label>
                  <div className="relative">
                    <input
                      type={showPassword[field.showKey] ? "text" : "password"}
                      className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-3 text-gray-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none pr-12"
                      value={passwordForm[field.name]}
                      onChange={(e) =>
                        setPasswordForm((prev) => ({
                          ...prev,
                          [field.name]: e.target.value,
                        }))
                      }
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword((prev) => ({
                          ...prev,
                          [field.showKey]: !prev[field.showKey],
                        }))
                      }
                      className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-700"
                    >
                      {showPassword[field.showKey] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-end gap-3 pt-4">
                <button
                  type="button"
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-semibold hover:border-gray-400 transition"
                  onClick={() => setShowPasswordModal(false)}
                  disabled={passwordSaving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg transition disabled:opacity-60"
                  disabled={passwordSaving}
                >
                  {passwordSaving ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Account Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="w-full max-w-md bg-white border border-gray-200 rounded-2xl shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm uppercase tracking-widest text-red-600 font-semibold">
                  Danger Zone
                </p>
                <h2 className="text-2xl font-bold mt-1 text-gray-900">Delete Account</h2>
              </div>
              <button
                onClick={closeDeleteModal}
                className="text-gray-400 hover:text-gray-700 transition"
                disabled={deleteLoading}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-1" />
              <div className="text-sm text-red-700">
                <p className="font-semibold mb-1">This action is permanent.</p>
                <p>
                  All of your enrollments and learning progress will be deleted immediately.
                  To confirm, type <span className="font-semibold">Delete</span> below.
                </p>
              </div>
            </div>

            <form className="space-y-4" onSubmit={handleDeleteAccount}>
              <div>
                <label className="text-sm text-gray-600 mb-1 block">
                  Type "{DELETE_KEYWORD}" to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-3 text-gray-900 focus:border-red-500 focus:ring-1 focus:ring-red-500 outline-none"
                  placeholder="Delete"
                  disabled={deleteLoading}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-semibold hover:border-gray-400 transition"
                  onClick={closeDeleteModal}
                  disabled={deleteLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg font-semibold bg-red-600 hover:bg-red-700 text-white transition disabled:opacity-60"
                  disabled={deleteLoading || deleteConfirmation.trim() !== DELETE_KEYWORD}
                >
                  {deleteLoading ? "Deleting..." : "Delete Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;


