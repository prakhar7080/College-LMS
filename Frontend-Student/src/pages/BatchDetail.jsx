import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { getBatchById } from "../api/batchApi.js";
import { getBatchMaterials, uploadMaterial } from "../api/materialApi.js";
import { getBatchQuizzes } from "../api/quizApi.js";
import { submitAssignment, getMySubmission } from "../api/submissionApi.js";
import { getBatchAnnouncements } from "../api/announcementApi.js";
import { getBatchMessages, postBatchMessage } from "../api/communityApi.js";
import { getSessions, getMyAttendanceSummary } from "../api/attendanceApi.js";
import { toast } from "react-toastify";
import { ArrowLeft, FileText, Edit, File, Download, ClipboardList, Bell, Pin, Clock, Award, Link as LinkIcon, Calendar, MessageSquare, Send, Phone, Mail, User, Upload, CheckCircle, XCircle } from "lucide-react";
import Loader from "../components/Loader.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const BatchDetail = () => {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [batch, setBatch] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [messages, setMessages] = useState([]);
  const [communityLoading, setCommunityLoading] = useState(true);
  const [newMessage, setNewMessage] = useState("");
  const [newMaterial, setNewMaterial] = useState({
    title: "",
    description: "",
    type: "note",
    linkUrl: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("announcements");
  const [submissions, setSubmissions] = useState({}); // materialId -> submission
  const [submissionFiles, setSubmissionFiles] = useState({}); // materialId -> file
  const [submitting, setSubmitting] = useState({}); // materialId -> boolean
  const [sessions, setSessions] = useState([]);
  const [attendanceSummary, setAttendanceSummary] = useState({
    present: 0,
    absent: 0,
    late: 0,
    excused: 0,
    totalSessions: 0,
    attendedSessions: 0,
  });
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    loadBatchData();
  }, [batchId]);

  // Poll messages every 5s to emulate chat updates
  useEffect(() => {
    const interval = setInterval(() => {
      fetchMessages();
    }, 5000);
    return () => clearInterval(interval);
  }, [batchId]);

  const fetchMessages = async () => {
    try {
      const res = await getBatchMessages(batchId);
      setMessages(res.data?.messages || []);
      setCommunityLoading(false);
    } catch (err) {
      // silent to avoid noisy toasts
    }
  };

  const loadBatchData = async () => {
    try {
      const [batchRes, materialsRes, quizzesRes, announcementsRes, messagesRes, sessionsRes, summaryRes] = await Promise.all([
        getBatchById(batchId),
        getBatchMaterials(batchId),
        getBatchQuizzes(batchId).catch(() => ({ quizzes: [] })),
        getBatchAnnouncements(batchId).catch(() => ({ announcements: [] })),
        getBatchMessages(batchId).catch(() => ({ messages: [] })),
        getSessions(batchId).catch(() => ({ data: { sessions: [] } })),
        getMyAttendanceSummary(batchId).catch(() => ({ data: { summary: {}, totalSessions: 0, attendedSessions: 0 } })),
      ]);
      setBatch(batchRes.data.batch);
      const materialsList = materialsRes.data.materials || [];
      setMaterials(materialsList);
      setSessions(sessionsRes.data?.sessions || []);
      const summary = summaryRes.data?.summary || {};
      setAttendanceSummary({
        present: summary.present || 0,
        absent: summary.absent || 0,
        late: summary.late || 0,
        excused: summary.excused || 0,
        totalSessions: summaryRes.data?.totalSessions || 0,
        attendedSessions: summaryRes.data?.attendedSessions || 0,
      });
      
      // Load submissions for assignments
      const assignmentIds = materialsList.filter(m => m.type === "assignment").map(m => m._id);
      const submissionPromises = assignmentIds.map(materialId => 
        getMySubmission(materialId).then(res => ({ materialId, submission: res.data.submission }))
          .catch(() => ({ materialId, submission: null }))
      );
      const submissionResults = await Promise.all(submissionPromises);
      const submissionsMap = {};
      submissionResults.forEach(({ materialId, submission }) => {
        submissionsMap[materialId] = submission;
      });
      setSubmissions(submissionsMap);
      
      setQuizzes(quizzesRes.quizzes || []);
      setAnnouncements(announcementsRes.announcements || []);
      setMessages(messagesRes.data?.messages || []);
      setCommunityLoading(false);
    } catch (err) {
      toast.error("Failed to load batch data");
    } finally {
      setLoading(false);
      setCommunityLoading(false);
    }
  };
  
  const handleSubmitAssignment = async (materialId) => {
    const file = submissionFiles[materialId];
    if (!file) {
      toast.error("Please select a PDF file to submit");
      return;
    }

    setSubmitting({ ...submitting, [materialId]: true });
    try {
      const formData = new FormData();
      formData.append("file", file);
      await submitAssignment(materialId, formData);
      toast.success("Assignment submitted successfully!");
      setSubmissionFiles({ ...submissionFiles, [materialId]: null });
      await loadBatchData(); // Reload to get updated submission
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to submit assignment");
    } finally {
      setSubmitting({ ...submitting, [materialId]: false });
    }
  };

  const handleUploadMaterial = async (e) => {
    e.preventDefault();
    try {
      if (newMaterial.type === "note") {
        if (!selectedFile) {
          toast.error("Please select a PDF file");
          return;
        }
      } else if (newMaterial.type === "link") {
        if (!newMaterial.linkUrl?.trim()) {
          toast.error("Please enter a link URL");
          return;
        }
      }

      const formData = new FormData();
      formData.append("title", newMaterial.title);
      formData.append("description", newMaterial.description || "");
      formData.append("type", newMaterial.type);
      if (newMaterial.type === "note") {
        formData.append("file", selectedFile);
      } else if (newMaterial.type === "link") {
        formData.append("linkUrl", newMaterial.linkUrl.trim());
      }

      await uploadMaterial(batchId, formData);
      toast.success("Material posted");
      setNewMaterial({ title: "", description: "", type: "note", linkUrl: "" });
      setSelectedFile(null);
      await loadBatchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to upload material");
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader text="Loading batch..." />
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Batch not found</p>
          <button
            onClick={() => navigate("/dashboard")}
            className="text-emerald-600 hover:text-emerald-800"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const handleSendMessage = async (e) => {
    e?.preventDefault?.();
    if (!newMessage.trim()) {
      toast.warn("Enter a message");
      return;
    }
    try {
      const res = await postBatchMessage(batchId, newMessage.trim());
      const msg = res.data?.data || res.data?.message || res.data;
      if (msg) setMessages((prev) => [...prev, msg]);
      setNewMessage("");
      fetchMessages();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send message");
    }
  };

  const tabs = [
    { id: "announcements", label: "Announcements", icon: Bell, count: announcements.length },
    { id: "materials", label: "Materials", icon: FileText, count: materials.length },
    { id: "quizzes", label: "Quizzes", icon: ClipboardList, count: quizzes.length },
    { id: "attendance", label: "Attendance", icon: Calendar, count: sessions.length },
    { id: "community", label: "Community", icon: MessageSquare, count: messages.length },
  ];

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <button
          onClick={() => navigate("/dashboard")}
          className="mb-4 flex items-center text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </button>

        {/* Batch Header */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{batch.name}</h1>
          <p className="text-gray-600 mb-4">{batch.description || "No description"}</p>
          
          {/* Teacher Contact Information */}
          {batch.teacher && (
            <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
              <h3 className="text-sm font-semibold text-emerald-900 mb-3 flex items-center gap-2">
                <User className="w-4 h-4" />
                Teacher Contact Information
              </h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <User className="w-4 h-4 text-emerald-600" />
                  <span className="font-medium text-gray-700">Name:</span>
                  <span className="text-gray-900">{batch.teacher.name || "N/A"}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="w-4 h-4 text-emerald-600" />
                  <span className="font-medium text-gray-700">Email:</span>
                  <a href={`mailto:${batch.teacher.email}`} className="text-emerald-600 hover:text-emerald-800 hover:underline">
                    {batch.teacher.email || "N/A"}
                  </a>
                </div>
                {batch.teacher.phone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="w-4 h-4 text-emerald-600" />
                    <span className="font-medium text-gray-700">Phone:</span>
                    <a href={`tel:${batch.teacher.phone}`} className="text-emerald-600 hover:text-emerald-800 hover:underline">
                      {batch.teacher.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="border-b border-gray-200">
            <div className="flex">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-4 text-sm font-medium border-b-2 transition ${
                    activeTab === tab.id
                      ? "border-emerald-500 text-emerald-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                  {tab.count > 0 && (
                    <span className={`px-2 py-0.5 text-xs rounded-full ${
                      activeTab === tab.id
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-gray-100 text-gray-600"
                    }`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6">
            {/* Announcements Tab */}
            {activeTab === "announcements" && (
              <div>
                {announcements.length === 0 ? (
                  <div className="text-center py-12">
                    <Bell className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No announcements yet</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {announcements.map((announcement) => (
                      <div
                        key={announcement._id}
                        className={`border rounded-lg p-4 ${
                          announcement.isPinned
                            ? "border-emerald-300 bg-emerald-50"
                            : "border-gray-200"
                        }`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {announcement.isPinned && (
                              <Pin className="w-4 h-4 text-emerald-600" />
                            )}
                            <h3 className="font-semibold text-gray-900">
                              {announcement.title}
                            </h3>
                          </div>
                          <span className="text-xs text-gray-500">
                            {formatDate(announcement.createdAt)}
                          </span>
                        </div>
                        <p className="text-gray-700 whitespace-pre-wrap">
                          {announcement.content}
                        </p>
                        <p className="text-xs text-gray-500 mt-3">
                          Posted by {announcement.createdBy?.name || "Teacher"}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Materials Tab */}
            {activeTab === "materials" && (
              <div>
                {batch?.isCR && (
                  <div className="mb-6 border border-emerald-200 bg-emerald-50 rounded-lg p-4">
                    <h3 className="text-lg font-semibold text-emerald-800 mb-3">
                      You are a Class Representative — post materials (notes or links)
                    </h3>
                    <form onSubmit={handleUploadMaterial} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                          <input
                            required
                            type="text"
                            value={newMaterial.title}
                            onChange={(e) => setNewMaterial({ ...newMaterial, title: e.target.value })}
                            className="w-full border border-gray-300 rounded-md px-3 py-2"
                            placeholder="Material title"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
                          <select
                            value={newMaterial.type}
                            onChange={(e) => {
                              const val = e.target.value;
                              setNewMaterial((prev) => ({
                                ...prev,
                                type: val,
                                linkUrl: val === "link" ? prev.linkUrl : "",
                              }));
                              setSelectedFile(null);
                            }}
                            className="w-full border border-gray-300 rounded-md px-3 py-2"
                          >
                            <option value="note">Note (PDF)</option>
                            <option value="link">Link</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                        <textarea
                          value={newMaterial.description}
                          onChange={(e) => setNewMaterial({ ...newMaterial, description: e.target.value })}
                          className="w-full border border-gray-300 rounded-md px-3 py-2"
                          rows="2"
                          placeholder="Optional description"
                        />
                      </div>
                      {newMaterial.type === "note" ? (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">PDF File *</label>
                          <input
                            type="file"
                            accept="application/pdf"
                            onChange={(e) => setSelectedFile(e.target.files[0])}
                            className="w-full"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Link URL *</label>
                          <input
                            type="url"
                            value={newMaterial.linkUrl}
                            onChange={(e) => setNewMaterial({ ...newMaterial, linkUrl: e.target.value })}
                            className="w-full border border-gray-300 rounded-md px-3 py-2"
                            placeholder="https://example.com/resource"
                          />
                        </div>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="bg-emerald-600 text-white px-4 py-2 rounded-md hover:bg-emerald-700 text-sm font-medium"
                        >
                          Post Material
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {materials.length === 0 ? (
                  <div className="text-center py-12">
                    <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No materials available yet</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {materials.map((material) => (
                      <div
                        key={material._id}
                        className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                      >
                        <div className="flex items-start gap-3">
                          {material.type === "note" && <FileText className="w-6 h-6 text-purple-600 flex-shrink-0" />}
                          {material.type === "assignment" && <Edit className="w-6 h-6 text-green-600 flex-shrink-0" />}
                          {material.type === "link" && <LinkIcon className="w-6 h-6 text-blue-600 flex-shrink-0" />}
                          
                          <div className="flex-1">
                            <div className="flex items-center flex-wrap gap-2 mb-1">
                              <h3 className="font-semibold text-gray-900">{material.title}</h3>
                              <span className={`text-xs px-2 py-1 rounded ${
                                material.type === "note" ? "bg-purple-100 text-purple-700" :
                                material.type === "assignment" ? "bg-green-100 text-green-700" :
                                "bg-blue-100 text-blue-700"
                              }`}>
                                {material.type}
                              </span>
                            </div>
                            
                            {material.description && (
                              <p className="text-gray-600 text-sm mb-3">{material.description}</p>
                            )}
                            
                            {/* Due date for assignments */}
                            {material.type === "assignment" && material.dueDate && (
                              <div className={`mb-3 inline-flex items-center gap-2 text-sm px-3 py-1 rounded-full ${
                                new Date(material.dueDate) < new Date() 
                                  ? "bg-red-100 text-red-700" 
                                  : "bg-orange-100 text-orange-700"
                              }`}>
                                <Calendar className="w-4 h-4" />
                                Due: {new Date(material.dueDate).toLocaleString()}
                                {new Date(material.dueDate) < new Date() && " (Overdue)"}
                              </div>
                            )}
                            
                            {/* PDF Download for notes and assignments */}
                            {material.fileUrl && (material.type === "note" || material.type === "assignment") && (
                              <div className="bg-gray-50 p-4 rounded flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <File className="w-5 h-5 text-red-600" />
                                  <div>
                                    <p className="text-sm font-medium text-gray-900">
                                      {material.fileName || "PDF Document"}
                                    </p>
                                    {material.fileSize && (
                                      <p className="text-xs text-gray-500">
                                        {(material.fileSize / 1024 / 1024).toFixed(2)} MB
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <a
                                  href={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}${material.fileUrl}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 text-sm font-medium"
                                >
                                  <Download className="w-4 h-4" />
                                  View/Download
                                </a>
                              </div>
                            )}

                            {/* Assignment Submission Section */}
                            {material.type === "assignment" && (
                              <div className="border-t border-gray-200 pt-4 mt-4">
                                <h4 className="font-medium text-gray-900 mb-3">Submit Assignment</h4>
                                
                                {submissions[material._id] ? (
                                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                    <div className="flex items-start justify-between">
                                      <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                          <CheckCircle className="w-5 h-5 text-blue-600" />
                                          <span className="font-medium text-blue-900">Submitted</span>
                                          {submissions[material._id].isLate && (
                                            <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded">Late</span>
                                          )}
                                        </div>
                                        <p className="text-sm text-blue-700 mb-1">
                                          Submitted on: {new Date(submissions[material._id].submittedAt).toLocaleString()}
                                        </p>
                                        {submissions[material._id].fileName && (
                                          <p className="text-sm text-gray-600">
                                            File: {submissions[material._id].fileName}
                                          </p>
                                        )}
                                        {submissions[material._id].grade !== null && (
                                          <div className="mt-2">
                                            <span className="font-semibold text-gray-900">Grade: </span>
                                            <span className={`font-bold ${submissions[material._id].grade >= 70 ? "text-green-600" : submissions[material._id].grade >= 50 ? "text-yellow-600" : "text-red-600"}`}>
                                              {submissions[material._id].grade}%
                                            </span>
                                          </div>
                                        )}
                                        {submissions[material._id].feedback && (
                                          <div className="mt-2">
                                            <p className="text-sm font-medium text-gray-700">Feedback:</p>
                                            <p className="text-sm text-gray-600 bg-white p-2 rounded mt-1">
                                              {submissions[material._id].feedback}
                                            </p>
                                          </div>
                                        )}
                                        <a
                                          href={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}${submissions[material._id].fileUrl}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 text-sm mt-2"
                                        >
                                          <Download className="w-4 h-4" />
                                          View Submitted File
                                        </a>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-3">
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Upload PDF File *
                                      </label>
                                      <input
                                        type="file"
                                        accept="application/pdf"
                                        onChange={(e) => {
                                          setSubmissionFiles({ ...submissionFiles, [material._id]: e.target.files[0] });
                                        }}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                                      />
                                      {submissionFiles[material._id] && (
                                        <p className="text-xs text-gray-500 mt-1">
                                          Selected: {submissionFiles[material._id].name} ({(submissionFiles[material._id].size / 1024 / 1024).toFixed(2)} MB)
                                        </p>
                                      )}
                                    </div>
                                    <button
                                      onClick={() => handleSubmitAssignment(material._id)}
                                      disabled={!submissionFiles[material._id] || submitting[material._id]}
                                      className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-sm font-medium"
                                    >
                                      <Upload className="w-4 h-4" />
                                      {submitting[material._id] ? "Submitting..." : "Submit Assignment"}
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                            
                            {/* Link URL */}
                            {material.type === "link" && material.linkUrl && (
                              <a
                                href={material.linkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 hover:bg-blue-100 px-4 py-2 rounded-lg text-sm font-medium transition"
                              >
                                <LinkIcon className="w-4 h-4" />
                                Open Link
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

        {/* Attendance Tab */}
        {activeTab === "attendance" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <p className="text-xs text-gray-500">Present</p>
                <p className="text-3xl font-bold text-emerald-600">{attendanceSummary.present}</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <p className="text-xs text-gray-500">Absent</p>
                <p className="text-3xl font-bold text-red-600">{attendanceSummary.absent}</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <p className="text-xs text-gray-500">Late</p>
                <p className="text-3xl font-bold text-orange-600">{attendanceSummary.late}</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-lg p-4">
                <p className="text-xs text-gray-500">Excused</p>
                <p className="text-3xl font-bold text-blue-600">{attendanceSummary.excused}</p>
              </div>
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  Timetable & Status
                </h3>
                <p className="text-sm text-gray-500">
                  Sessions: {attendanceSummary.attendedSessions}/{attendanceSummary.totalSessions}
                </p>
              </div>
              {sessions.length === 0 ? (
                <div className="py-6 text-center text-gray-500 text-sm">No sessions scheduled</div>
              ) : (
                <div className="space-y-3">
                  {sessions.map((session) => (
                    <div
                      key={session._id}
                      className="border border-gray-200 rounded-lg p-3 flex items-start justify-between"
                    >
                      <div>
                        <p className="font-semibold text-gray-900">{session.title}</p>
                        <p className="text-sm text-gray-600">
                          {new Date(session.startTime).toLocaleString()} -{" "}
                          {new Date(session.endTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </p>
                        {session.location && (
                          <p className="text-sm text-gray-500 mt-1">Location: {session.location}</p>
                        )}
                      </div>
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          session.myStatus === "present"
                            ? "bg-emerald-100 text-emerald-700"
                            : session.myStatus === "absent"
                            ? "bg-red-100 text-red-700"
                            : session.myStatus === "late"
                            ? "bg-orange-100 text-orange-700"
                            : session.myStatus === "excused"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {session.myStatus ? session.myStatus : "Not marked"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Community Tab */}
        {activeTab === "community" && (
          <div className="flex flex-col h-[600px] border border-gray-200 rounded-lg overflow-hidden bg-white">
            {/* Chat Header */}
            {batch?.teacher && (
              <div className="bg-emerald-600 text-white p-4 border-b border-emerald-700">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center text-white font-semibold">
                    {batch.teacher.name?.charAt(0).toUpperCase() || "T"}
                  </div>
                  <div>
                    <p className="font-semibold">
                      {batch.teacher.name || "Teacher"}
                    </p>
                    <p className="text-xs text-emerald-100">
                      {batch.teacher.email || ""}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 bg-gray-50 space-y-3">
              {communityLoading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader size="small" text="Loading messages..." />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-gray-500 text-sm">No messages yet. Start the conversation!</p>
                </div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const isMyMessage = msg.sender?._id === user?._id || msg.senderRole === "student";
                    return (
                      <div
                        key={msg._id}
                        className={`flex ${isMyMessage ? "justify-start" : "justify-end"}`}
                      >
                        <div
                          className={`max-w-[70%] p-3 rounded-lg ${
                            isMyMessage
                              ? "bg-white text-gray-900 rounded-bl-none border border-gray-200" 
                              : "bg-emerald-600 text-white rounded-br-none"
                          }`}
                        >
                          <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                          <span className={`text-xs mt-1 block ${
                            isMyMessage ? "text-gray-500" : "text-emerald-100"
                          }`}>
                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* Message Input */}
            <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-gray-200 flex gap-3">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                placeholder="Type a message..."
              />
              <button
                type="submit"
                className="px-4 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </form>
          </div>
        )}

            {/* Quizzes Tab */}
            {activeTab === "quizzes" && (
              <div>
                {quizzes.length === 0 ? (
                  <div className="text-center py-12">
                    <ClipboardList className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No quizzes available yet</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {quizzes.map((quiz) => (
                      <div
                        key={quiz._id}
                        className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900 text-lg mb-1">
                              {quiz.title}
                            </h3>
                            {quiz.description && (
                              <p className="text-gray-600 text-sm mb-3">{quiz.description}</p>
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
                            
                            {/* Show previous attempts */}
                            {quiz.attemptCount > 0 && (
                              <div className="mt-3 flex items-center gap-4 text-sm">
                                <span className="text-gray-600">
                                  Attempts: {quiz.attemptCount}
                                </span>
                                {quiz.bestScore !== null && (
                                  <span className={`flex items-center gap-1 ${
                                    quiz.bestScore >= quiz.passingScore
                                      ? "text-green-600"
                                      : "text-orange-600"
                                  }`}>
                                    <Award className="w-4 h-4" />
                                    Best: {quiz.bestScore}%
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          
                          <Link
                            to={`/quiz/${quiz._id}`}
                            className="ml-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium transition"
                          >
                            {quiz.attemptCount > 0 ? "Retake Quiz" : "Start Quiz"}
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BatchDetail;
