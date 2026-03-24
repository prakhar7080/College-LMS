import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Plus, Trash2, ArrowLeft, Save, Edit, BarChart3, X, Clock } from "lucide-react";
import { toast } from "react-toastify";
import { createQuiz, getBatchQuizzes, deleteQuiz, getQuizStats, updateQuiz } from "../api/quizApi.js";
import Loader from "../components/Loader.jsx";

export default function QuizManager() {
  const { batchId } = useParams();
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [selectedQuizStats, setSelectedQuizStats] = useState(null);
  const [saving, setSaving] = useState(false);

  const [newQuiz, setNewQuiz] = useState({
    title: "",
    description: "",
    passingScore: 60,
    timeLimit: "",
    questions: [
      { question: "", options: ["", "", "", ""], correctAnswer: 0 }
    ]
  });

  useEffect(() => {
    loadQuizzes();
  }, [batchId]);

  const loadQuizzes = async () => {
    try {
      setLoading(true);
      const data = await getBatchQuizzes(batchId);
      setQuizzes(data.quizzes || []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load quizzes");
    } finally {
      setLoading(false);
    }
  };

  const handleAddQuestion = () => {
    setNewQuiz({
      ...newQuiz,
      questions: [
        ...newQuiz.questions,
        { question: "", options: ["", "", "", ""], correctAnswer: 0 }
      ]
    });
  };

  const handleRemoveQuestion = (index) => {
    if (newQuiz.questions.length <= 1) {
      toast.warning("Quiz must have at least one question");
      return;
    }
    setNewQuiz({
      ...newQuiz,
      questions: newQuiz.questions.filter((_, i) => i !== index)
    });
  };

  const handleQuestionChange = (index, field, value) => {
    const updatedQuestions = [...newQuiz.questions];
    updatedQuestions[index] = { ...updatedQuestions[index], [field]: value };
    setNewQuiz({ ...newQuiz, questions: updatedQuestions });
  };

  const handleOptionChange = (questionIndex, optionIndex, value) => {
    const updatedQuestions = [...newQuiz.questions];
    updatedQuestions[questionIndex].options[optionIndex] = value;
    setNewQuiz({ ...newQuiz, questions: updatedQuestions });
  };

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    
    // Validation
    for (let i = 0; i < newQuiz.questions.length; i++) {
      const q = newQuiz.questions[i];
      if (!q.question.trim()) {
        toast.error(`Question ${i + 1} text is required`);
        return;
      }
      const filledOptions = q.options.filter(opt => opt.trim());
      if (filledOptions.length < 2) {
        toast.error(`Question ${i + 1} must have at least 2 options`);
        return;
      }
    }

    try {
      setSaving(true);
      await createQuiz(batchId, {
        ...newQuiz,
        timeLimit: newQuiz.timeLimit ? parseInt(newQuiz.timeLimit) : null,
        questions: newQuiz.questions.map(q => ({
          ...q,
          options: q.options.filter(opt => opt.trim())
        }))
      });
      toast.success("Quiz created successfully!");
      setShowCreateModal(false);
      setNewQuiz({
        title: "",
        description: "",
        passingScore: 60,
        timeLimit: "",
        questions: [{ question: "", options: ["", "", "", ""], correctAnswer: 0 }]
      });
      loadQuizzes();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create quiz");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuiz = async (quizId) => {
    if (!window.confirm("Are you sure you want to delete this quiz? All student attempts will be deleted.")) {
      return;
    }

    try {
      await deleteQuiz(quizId);
      toast.success("Quiz deleted successfully");
      loadQuizzes();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete quiz");
    }
  };

  const handleViewStats = async (quizId) => {
    try {
      const data = await getQuizStats(quizId);
      setSelectedQuizStats(data.stats);
      setShowStatsModal(true);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load quiz stats");
    }
  };

  const handleToggleActive = async (quiz) => {
    try {
      await updateQuiz(quiz._id, { isActive: !quiz.isActive });
      toast.success(`Quiz ${quiz.isActive ? "deactivated" : "activated"} successfully`);
      loadQuizzes();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update quiz");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate(`/batch/${batchId}`)}
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Batch
          </button>
          
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-extrabold text-gray-900">Quiz Manager</h1>
              <p className="text-gray-500 mt-1">Create and manage quizzes for your batch</p>
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold transition"
            >
              <Plus className="w-5 h-5" />
              Create Quiz
            </button>
          </div>
        </div>

        {/* Quizzes List */}
        {loading ? (
          <Loader text="Loading quizzes..." />
        ) : quizzes.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-xl shadow-lg border border-gray-200">
            <div className="text-6xl mb-4">📝</div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No Quizzes Yet</h3>
            <p className="text-gray-500 mb-6">Create your first quiz to test your students' knowledge</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold transition"
            >
              <Plus className="w-5 h-5" />
              Create Quiz
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            {quizzes.map((quiz) => (
              <div
                key={quiz._id}
                className="bg-white rounded-xl p-6 shadow-lg border border-gray-200"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-xl font-bold text-gray-900">{quiz.title}</h3>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        quiz.isActive 
                          ? "bg-green-100 text-green-700" 
                          : "bg-gray-100 text-gray-600"
                      }`}>
                        {quiz.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    {quiz.description && (
                      <p className="text-gray-600 mb-3">{quiz.description}</p>
                    )}
                    <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                      <span>{quiz.questions?.length || 0} Questions</span>
                      <span>Pass: {quiz.passingScore}%</span>
                      {quiz.timeLimit && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {quiz.timeLimit} mins
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleViewStats(quiz._id)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                      title="View Statistics"
                    >
                      <BarChart3 className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => handleToggleActive(quiz)}
                      className={`px-3 py-1 text-sm rounded-lg transition ${
                        quiz.isActive
                          ? "bg-gray-100 text-gray-700 hover:bg-gray-200"
                          : "bg-green-100 text-green-700 hover:bg-green-200"
                      }`}
                    >
                      {quiz.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      onClick={() => handleDeleteQuiz(quiz._id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                      title="Delete Quiz"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create Quiz Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between">
                <h2 className="text-2xl font-bold text-gray-900">Create New Quiz</h2>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="text-gray-400 hover:text-gray-700 transition"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleCreateQuiz} className="p-6 space-y-6">
                {/* Quiz Details */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Quiz Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={newQuiz.title}
                      onChange={(e) => setNewQuiz({ ...newQuiz, title: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      placeholder="e.g., Chapter 1 Quiz"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Passing Score (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={newQuiz.passingScore}
                      onChange={(e) => setNewQuiz({ ...newQuiz, passingScore: parseInt(e.target.value) })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Description
                    </label>
                    <input
                      type="text"
                      value={newQuiz.description}
                      onChange={(e) => setNewQuiz({ ...newQuiz, description: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      placeholder="Optional description"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Time Limit (minutes)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={newQuiz.timeLimit}
                      onChange={(e) => setNewQuiz({ ...newQuiz, timeLimit: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      placeholder="Leave empty for no limit"
                    />
                  </div>
                </div>

                {/* Questions */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Questions</h3>
                    <button
                      type="button"
                      onClick={handleAddQuestion}
                      className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-medium"
                    >
                      <Plus className="w-4 h-4" />
                      Add Question
                    </button>
                  </div>

                  <div className="space-y-6">
                    {newQuiz.questions.map((question, qIndex) => (
                      <div
                        key={qIndex}
                        className="bg-gray-50 border border-gray-200 rounded-xl p-4"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <span className="text-sm font-semibold text-indigo-600">
                            Question {qIndex + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveQuestion(qIndex)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <input
                          type="text"
                          value={question.question}
                          onChange={(e) => handleQuestionChange(qIndex, "question", e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg mb-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                          placeholder="Enter question text"
                        />

                        <div className="grid md:grid-cols-2 gap-3">
                          {question.options.map((option, oIndex) => (
                            <div key={oIndex} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct-${qIndex}`}
                                checked={question.correctAnswer === oIndex}
                                onChange={() => handleQuestionChange(qIndex, "correctAnswer", oIndex)}
                                className="w-4 h-4 text-indigo-600"
                                title="Mark as correct answer"
                              />
                              <input
                                type="text"
                                value={option}
                                onChange={(e) => handleOptionChange(qIndex, oIndex, e.target.value)}
                                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                placeholder={`Option ${oIndex + 1}`}
                              />
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-gray-500 mt-2">
                          Select the radio button next to the correct answer
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Submit */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 border border-gray-300 rounded-lg font-semibold hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold transition disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? "Creating..." : "Create Quiz"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Stats Modal */}
        {showStatsModal && selectedQuizStats && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="w-full max-w-6xl bg-white rounded-2xl shadow-2xl max-h-[90vh] overflow-hidden flex flex-col">
              <div className="border-b border-gray-200 p-6 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Quiz Analytics</h2>
                  {selectedQuizStats.quizInfo && (
                    <p className="text-sm text-gray-500 mt-1">{selectedQuizStats.quizInfo.title}</p>
                  )}
                </div>
                <button
                  onClick={() => setShowStatsModal(false)}
                  className="text-gray-400 hover:text-gray-700 transition"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {/* Overview Stats */}
                {selectedQuizStats.overview && (
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                    <div className="bg-blue-50 rounded-xl p-4 text-center">
                      <p className="text-3xl font-bold text-blue-600">{selectedQuizStats.overview.totalAttempts}</p>
                      <p className="text-sm text-gray-600">Total Attempts</p>
                    </div>
                    <div className="bg-green-50 rounded-xl p-4 text-center">
                      <p className="text-3xl font-bold text-green-600">{selectedQuizStats.overview.uniqueStudents || selectedQuizStats.uniqueStudents}</p>
                      <p className="text-sm text-gray-600">Students</p>
                    </div>
                    <div className="bg-purple-50 rounded-xl p-4 text-center">
                      <p className="text-3xl font-bold text-purple-600">{selectedQuizStats.overview.passRate || selectedQuizStats.passRate}%</p>
                      <p className="text-sm text-gray-600">Pass Rate</p>
                    </div>
                    <div className="bg-orange-50 rounded-xl p-4 text-center">
                      <p className="text-3xl font-bold text-orange-600">{selectedQuizStats.overview.avgScore || selectedQuizStats.avgScore}%</p>
                      <p className="text-sm text-gray-600">Avg Score</p>
                    </div>
                    {selectedQuizStats.overview.avgTimeTaken && (
                      <div className="bg-indigo-50 rounded-xl p-4 text-center">
                        <p className="text-2xl font-bold text-indigo-600">{Math.round(selectedQuizStats.overview.avgTimeTaken / 60)}m</p>
                        <p className="text-sm text-gray-600">Avg Time</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Score Distribution */}
                {selectedQuizStats.scoreDistribution && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Score Distribution</h3>
                    <div className="bg-gray-50 rounded-xl p-4">
                      <div className="space-y-3">
                        {selectedQuizStats.scoreDistribution.map((range, idx) => (
                          <div key={idx}>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-sm font-medium text-gray-700">{range.range}%</span>
                              <span className="text-sm text-gray-600">{range.count} students</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-4">
                              <div
                                className="bg-indigo-600 h-4 rounded-full transition-all"
                                style={{
                                  width: `${(range.count / (selectedQuizStats.overview?.totalAttempts || selectedQuizStats.totalAttempts || 1)) * 100}%`
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Question Statistics */}
                {selectedQuizStats.questionStats && selectedQuizStats.questionStats.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Question Performance</h3>
                    <div className="space-y-4">
                      {selectedQuizStats.questionStats.map((qStat, idx) => (
                        <div key={idx} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h4 className="font-semibold text-gray-900">
                                Q{qStat.questionNumber}: {qStat.question}
                              </h4>
                              <p className="text-sm text-gray-600 mt-1">
                                Correct Answer: <span className="font-medium text-green-700">{qStat.correctAnswer}</span>
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-2xl font-bold text-indigo-600">{qStat.correctPercentage}%</p>
                              <p className="text-xs text-gray-500">Correct Rate</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2 mt-3">
                            {qStat.optionStats.map((optStat, optIdx) => (
                              <div key={optIdx} className={`p-2 rounded text-sm ${
                                optStat.option === qStat.correctAnswer
                                  ? "bg-green-50 border border-green-200"
                                  : "bg-gray-50"
                              }`}>
                                <div className="flex justify-between items-center">
                                  <span className={optStat.option === qStat.correctAnswer ? "font-semibold text-green-700" : "text-gray-700"}>
                                    {optStat.option}
                                  </span>
                                  <span className="text-gray-600">{optStat.percentage}%</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Student Performance */}
                {selectedQuizStats.studentBestAttempts && selectedQuizStats.studentBestAttempts.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">Student Performance</h3>
                    <div className="bg-gray-50 rounded-xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead className="bg-gray-100">
                            <tr>
                              <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Student</th>
                              <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Best Score</th>
                              <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 bg-white">
                            {selectedQuizStats.studentBestAttempts.map((attempt, idx) => (
                              <tr key={idx}>
                                <td className="px-4 py-3">
                                  <p className="font-medium text-gray-900">{attempt.student?.name}</p>
                                  <p className="text-sm text-gray-500">{attempt.student?.email}</p>
                                </td>
                                <td className="px-4 py-3 text-center font-semibold text-gray-900">
                                  {attempt.percentage}%
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                                    attempt.passed 
                                      ? "bg-green-100 text-green-700" 
                                      : "bg-red-100 text-red-700"
                                  }`}>
                                    {attempt.passed ? "Passed" : "Failed"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


