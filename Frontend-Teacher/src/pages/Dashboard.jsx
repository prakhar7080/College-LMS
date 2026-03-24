import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getTeacherBatches } from "../api/batchApi.js";
import { fetchProfileStats } from "../api/userApi.js";
import { toast } from "react-toastify";
import { Plus, Users, Copy, Edit, Trash2, BookOpen, ClipboardList, CheckCircle, Calendar } from "lucide-react";

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBatch, setNewBatch] = useState({ name: "", description: "" });
  const [stats, setStats] = useState({
    batchCount: 0,
    totalStudents: 0,
    activeBatches: 0,
    pendingGrading: 0,
    upcomingAssignments: 0,
    activeQuizzes: 0
  });

  useEffect(() => {
    loadBatches();
    loadStats();
  }, []);

  const loadBatches = async () => {
    try {
      const res = await getTeacherBatches();
      setBatches(res.data.batches || []);
    } catch (err) {
      toast.error("Failed to load batches");
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await fetchProfileStats();
      const statsData = response.stats || response;
      setStats({
        batchCount: statsData.batchCount ?? 0,
        totalStudents: statsData.totalStudents ?? 0,
        activeBatches: statsData.activeBatches ?? 0,
        pendingGrading: statsData.pendingGrading ?? 0,
        upcomingAssignments: statsData.upcomingAssignments ?? 0,
        activeQuizzes: statsData.activeQuizzes ?? 0
      });
    } catch (err) {
      console.error("Failed to load stats:", err);
    }
  };

  const handleCreateBatch = async (e) => {
    e.preventDefault();
    try {
      const { createBatch } = await import("../api/batchApi.js");
      await createBatch(newBatch);
      toast.success("Batch created successfully!");
      setShowCreateModal(false);
      setNewBatch({ name: "", description: "" });
      loadBatches();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create batch");
    }
  };

  const copyJoinCode = (code) => {
    navigator.clipboard.writeText(code);
    toast.success("Join code copied to clipboard!");
  };

  const handleDeleteBatch = async (batchId) => {
    if (!window.confirm("Are you sure you want to delete this batch?")) return;
    try {
      const { deleteBatch } = await import("../api/batchApi.js");
      await deleteBatch(batchId);
      toast.success("Batch deleted successfully!");
      loadBatches();
    } catch (err) {
      toast.error("Failed to delete batch");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
            <p className="mt-2 text-gray-600">Welcome back, {user?.name}</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700"
          >
            <Plus className="w-5 h-5" />
            Create Batch
          </button>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Batches</p>
                <p className="text-3xl font-bold text-indigo-600">{stats.batchCount}</p>
                <p className="text-xs text-gray-500 mt-1">{stats.activeBatches} active</p>
              </div>
              <BookOpen className="w-10 h-10 text-indigo-600 opacity-50" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Students</p>
                <p className="text-3xl font-bold text-green-600">{stats.totalStudents}</p>
              </div>
              <Users className="w-10 h-10 text-green-600 opacity-50" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Pending Grading</p>
                <p className="text-3xl font-bold text-orange-600">{stats.pendingGrading}</p>
                {stats.pendingGrading > 0 && (
                  <p className="text-xs text-orange-600 mt-1 font-medium">Needs attention</p>
                )}
              </div>
              <CheckCircle className="w-10 h-10 text-orange-600 opacity-50" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Active Quizzes</p>
                <p className="text-3xl font-bold text-purple-600">{stats.activeQuizzes}</p>
              </div>
              <ClipboardList className="w-10 h-10 text-purple-600 opacity-50" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Upcoming Assignments</p>
                <p className="text-3xl font-bold text-blue-600">{stats.upcomingAssignments}</p>
                <p className="text-xs text-gray-500 mt-1">Due in next 7 days</p>
              </div>
              <Calendar className="w-10 h-10 text-blue-600 opacity-50" />
            </div>
          </div>
        </div>

        {batches.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-500">No batches yet. Create your first batch!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {batches.map((batch) => (
              <div key={batch._id} className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{batch.name}</h3>
                <p className="text-gray-600 mb-4">{batch.description || "No description"}</p>
                
                <div className="mb-4">
                  <div className="flex items-center justify-between bg-gray-50 p-3 rounded">
                    <span className="text-sm font-medium text-gray-700">Join Code:</span>
                    <div className="flex items-center gap-2">
                      <code className="text-lg font-bold text-blue-600">{batch.joinCode}</code>
                      <button
                        onClick={() => copyJoinCode(batch.joinCode)}
                        className="text-gray-500 hover:text-blue-600"
                        title="Copy code"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center text-gray-600 mb-4">
                  <Users className="w-4 h-4 mr-2" />
                  <span>{batch.studentCount || 0} students</span>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => navigate(`/batches/${batch._id}`)}
                    className="flex-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                  >
                    View
                  </button>
                  <button
                    onClick={() => navigate(`/batches/${batch._id}/edit`)}
                    className="bg-gray-200 text-gray-700 px-4 py-2 rounded hover:bg-gray-300"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteBatch(batch._id)}
                    className="bg-red-200 text-red-700 px-4 py-2 rounded hover:bg-red-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Batch Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h2 className="text-2xl font-bold mb-4">Create New Batch</h2>
            <form onSubmit={handleCreateBatch}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Batch Name *
                </label>
                <input
                  type="text"
                  required
                  value={newBatch.name}
                  onChange={(e) => setNewBatch({ ...newBatch, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Computer Science 2024"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  value={newBatch.description}
                  onChange={(e) => setNewBatch({ ...newBatch, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                  placeholder="Optional description"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;


