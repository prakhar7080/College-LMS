import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getStudentBatches, joinBatch } from "../api/batchApi.js";
import { fetchProfileStats } from "../api/userApi.js";
import { toast } from "react-toastify";
import { Plus, BookOpen, ClipboardList, Award, TrendingUp, Calendar, Clock } from "lucide-react";

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [stats, setStats] = useState({
    batchCount: 0,
    totalQuizzes: 0,
    passedQuizzes: 0,
    avgQuizScore: 0,
    learningStreakDays: 0,
    upcomingAssignments: 0,
    recentGrades: []
  });

  useEffect(() => {
    loadBatches();
    loadStats();
  }, []);

  const loadBatches = async () => {
    try {
      const res = await getStudentBatches();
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
        totalQuizzes: statsData.totalQuizzes ?? 0,
        passedQuizzes: statsData.passedQuizzes ?? 0,
        avgQuizScore: statsData.avgQuizScore ?? 0,
        learningStreakDays: statsData.learningStreakDays ?? 0,
        upcomingAssignments: statsData.upcomingAssignments ?? 0,
        recentGrades: statsData.recentGrades || []
      });
    } catch (err) {
      console.error("Failed to load stats:", err);
    }
  };

  const handleJoinBatch = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) {
      toast.error("Please enter a join code");
      return;
    }

    try {
      await joinBatch(joinCode.toUpperCase());
      toast.success("Successfully joined batch!");
      setShowJoinModal(false);
      setJoinCode("");
      loadBatches();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to join batch");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Batches</h1>
            <p className="mt-2 text-gray-600">Welcome back, {user?.name}</p>
          </div>
          <button
            onClick={() => setShowJoinModal(true)}
            className="bg-green-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-green-700"
          >
            <Plus className="w-5 h-5" />
            Join Batch
          </button>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Enrolled Batches</p>
                <p className="text-3xl font-bold text-emerald-600">{stats.batchCount}</p>
              </div>
              <BookOpen className="w-10 h-10 text-emerald-600 opacity-50" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Avg Quiz Score</p>
                <p className="text-3xl font-bold text-blue-600">{stats.avgQuizScore}%</p>
              </div>
              <Award className="w-10 h-10 text-blue-600 opacity-50" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Quizzes Passed</p>
                <p className="text-3xl font-bold text-purple-600">{stats.passedQuizzes}/{stats.totalQuizzes}</p>
              </div>
              <ClipboardList className="w-10 h-10 text-purple-600 opacity-50" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 mb-1">Upcoming Assignments</p>
                <p className="text-3xl font-bold text-orange-600">{stats.upcomingAssignments}</p>
              </div>
              <Calendar className="w-10 h-10 text-orange-600 opacity-50" />
            </div>
          </div>
        </div>

        {/* Recent Grades */}
        {stats.recentGrades.length > 0 && (
          <div className="bg-white rounded-lg shadow-md p-6 mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600" />
              Recent Grades
            </h2>
            <div className="space-y-3">
              {stats.recentGrades.map((grade, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{grade.assignmentTitle}</p>
                    <p className="text-sm text-gray-500">
                      {grade.gradedAt ? new Date(grade.gradedAt).toLocaleDateString() : "Recently"}
                    </p>
                  </div>
                  <div className={`text-2xl font-bold ${grade.grade >= 70 ? "text-green-600" : grade.grade >= 50 ? "text-yellow-600" : "text-red-600"}`}>
                    {grade.grade}%
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {batches.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg mb-2">No batches yet</p>
            <p className="text-gray-400">Join a batch using a code from your teacher</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {batches.map((batch) => (
              <div
                key={batch._id}
                onClick={() => navigate(`/batches/${batch._id}`)}
                className="bg-white rounded-lg shadow-md p-6 cursor-pointer hover:shadow-lg transition"
              >
                <h3 className="text-xl font-semibold text-gray-900 mb-2">{batch.name}</h3>
                <p className="text-gray-600 mb-4">
                  {batch.description || "No description"}
                </p>
                <div className="flex items-center text-gray-500 text-sm">
                  <span>Teacher: {batch.teacher?.name || "Unknown"}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Join Batch Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h2 className="text-2xl font-bold mb-4">Join Batch</h2>
            <form onSubmit={handleJoinBatch}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Enter Join Code *
                </label>
                <input
                  type="text"
                  required
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-center text-2xl font-bold tracking-wider"
                  placeholder="ABCD12"
                  maxLength={6}
                />
                <p className="mt-2 text-sm text-gray-500">
                  Ask your teacher for the batch join code
                </p>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowJoinModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                >
                  Join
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


