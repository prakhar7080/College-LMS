import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { getBatchById, getBatchStudents, updateClassRepresentatives } from "../api/batchApi.js";
import { getBatchMaterials, uploadMaterial, deleteMaterial } from "../api/materialApi.js";
import { getBatchAnnouncements, createAnnouncement, deleteAnnouncement } from "../api/announcementApi.js";
import { getBatchQuizzes } from "../api/quizApi.js";
import { getAssignmentSubmissions, gradeSubmission } from "../api/submissionApi.js";
import {
  createSession,
  getSessions,
  getSessionAttendance,
  markAttendance,
  updateSession,
  deleteSession,
} from "../api/attendanceApi.js";
import { getBatchMessages, postBatchMessage } from "../api/communityApi.js";
import { toast } from "react-toastify";
import { 
  ArrowLeft, Plus, Users, FileText, Edit, Trash2, File, Download, 
  Bell, ClipboardList, Pin, X, Send, Link as LinkIcon, Calendar, MessageSquare, Phone, Mail, User as UserIcon, CheckCircle, Star
} from "lucide-react";
import Loader from "../components/Loader.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const BatchDetail = () => {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [batch, setBatch] = useState(null);
  const [students, setStudents] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [messages, setMessages] = useState([]);
  const [communityLoading, setCommunityLoading] = useState(true);
  const [newMessage, setNewMessage] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [crIds, setCrIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("announcements");
  
  // Modal states
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  
  const [newMaterial, setNewMaterial] = useState({
    title: "",
    description: "",
    type: "note",
    linkUrl: "",
    dueDate: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: "",
    content: "",
    isPinned: false,
  });
  const [showCRModal, setShowCRModal] = useState(false);
  const [showStudentContactModal, setShowStudentContactModal] = useState(false);
  const [selectedStudentContact, setSelectedStudentContact] = useState(null);
  const [showSubmissionsModal, setShowSubmissionsModal] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [submissionStats, setSubmissionStats] = useState(null);
  const [gradingSubmissions, setGradingSubmissions] = useState({}); // submissionId -> {grade, feedback}
  const [savingGrade, setSavingGrade] = useState({}); // submissionId -> boolean

  // Attendance & Timetable
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [newSession, setNewSession] = useState({
    title: "",
    startTime: "",
    endTime: "",
    location: "",
  });
  const [creatingSession, setCreatingSession] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [sessionAttendance, setSessionAttendance] = useState({}); // studentId -> status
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

  // Poll messages every 5s like a lightweight chat
  useEffect(() => {
    if (!selectedStudentId) return;
    const interval = setInterval(() => {
      fetchMessages(selectedStudentId);
    }, 5000);
    return () => clearInterval(interval);
  }, [batchId, selectedStudentId]);

  const fetchMessages = async (studentIdParam) => {
    if (!studentIdParam) return;
    try {
      const res = await getBatchMessages(batchId, studentIdParam);
      setMessages(res.data?.messages || []);
      setCommunityLoading(false);
    } catch (err) {
      // silent fail to avoid toast spam
    }
  };

  const loadBatchData = async () => {
    try {
      const [batchRes, materialsRes, announcementsRes, quizzesRes, sessionsRes] = await Promise.all([
        getBatchById(batchId),
        getBatchMaterials(batchId),
        getBatchAnnouncements(batchId).catch(() => ({ announcements: [] })),
        getBatchQuizzes(batchId).catch(() => ({ quizzes: [] })),
        getSessions(batchId).catch(() => ({ data: { sessions: [] } })),
      ]);
      setBatch(batchRes.data.batch);
      setCrIds(batchRes.data.batch.classRepresentatives?.map((cr) => cr._id) || []);
      setMaterials(materialsRes.data.materials || []);
      setAnnouncements(announcementsRes.announcements || []);
      setQuizzes(quizzesRes.quizzes || []);
      setSessions(sessionsRes.data?.sessions || []);
      await loadStudents();
      setCommunityLoading(false);
    } catch (err) {
      toast.error("Failed to load batch data");
    } finally {
      setLoading(false);
      setCommunityLoading(false);
    }
  };

  const loadStudents = async () => {
    try {
      const res = await getBatchStudents(batchId);
      const list = res.data.students || [];
      setStudents(list);
      if (list.length > 0 && !selectedStudentId) {
        setSelectedStudentId(list[0]._id);
        // fetch messages for first student
        fetchMessages(list[0]._id);
      }
    } catch (err) {
      console.error("Failed to load students");
    }
  };

  const toggleCR = async (studentId) => {
    const isSelected = crIds.includes(studentId);
    let next = [];
    if (isSelected) {
      next = crIds.filter((id) => id !== studentId);
    } else {
      if (crIds.length >= 2) {
        toast.warn("You can select only two CRs");
        return;
      }
      next = [...crIds, studentId];
    }
    setCrIds(next);
    try {
      await updateClassRepresentatives(batchId, next);
      toast.success("Class representatives updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update CRs");
      // revert on error
      setCrIds(crIds);
    }
  };

  const handleUploadMaterial = async (e) => {
    e.preventDefault();
    try {
      const formData = new FormData();
      formData.append("title", newMaterial.title);
      formData.append("description", newMaterial.description || "");
      formData.append("type", newMaterial.type);
      
      if (newMaterial.type === "note" || newMaterial.type === "assignment") {
        // PDF file is required for notes and assignments
        if (!selectedFile) {
          toast.error("Please select a PDF file");
          return;
        }
        formData.append("file", selectedFile);
        
        // Add due date for assignments
        if (newMaterial.type === "assignment") {
          if (!newMaterial.dueDate) {
            toast.error("Please select a due date for the assignment");
            return;
          }
          formData.append("dueDate", newMaterial.dueDate);
        }
      } else if (newMaterial.type === "link") {
        // URL is required for links
        if (!newMaterial.linkUrl || !newMaterial.linkUrl.trim()) {
          toast.error("Please enter a URL");
          return;
        }
        formData.append("linkUrl", newMaterial.linkUrl.trim());
      }

      await uploadMaterial(batchId, formData);
      toast.success("Material uploaded successfully!");
      setShowMaterialModal(false);
      setNewMaterial({ title: "", description: "", type: "note", linkUrl: "", dueDate: "" });
      setSelectedFile(null);
      loadBatchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to upload material");
    }
  };

  const handleDeleteMaterial = async (materialId) => {
    if (!window.confirm("Are you sure you want to delete this material?")) return;
    try {
      await deleteMaterial(materialId);
      toast.success("Material deleted successfully!");
      loadBatchData();
    } catch (err) {
      toast.error("Failed to delete material");
    }
  };

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    try {
      await createAnnouncement(batchId, newAnnouncement);
      toast.success("Announcement posted successfully!");
      setShowAnnouncementModal(false);
      setNewAnnouncement({ title: "", content: "", isPinned: false });
      loadBatchData();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to post announcement");
    }
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault?.();
    if (!newMessage.trim()) {
      toast.warn("Enter a message");
      return;
    }
    try {
      if (!selectedStudentId) {
        toast.warn("Select a student to reply");
        return;
      }
      const res = await postBatchMessage(batchId, newMessage.trim(), selectedStudentId);
      const msg = res.data?.data || res.data?.message || res.data;
      if (msg) {
        setMessages((prev) => [...prev, msg]);
      }
      setNewMessage("");
      // refresh to pull others' messages as well
      fetchMessages(selectedStudentId);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send message");
    }
  };

  const handleDeleteAnnouncement = async (announcementId) => {
    if (!window.confirm("Are you sure you want to delete this announcement?")) return;
    try {
      await deleteAnnouncement(announcementId);
      toast.success("Announcement deleted successfully!");
      loadBatchData();
    } catch (err) {
      toast.error("Failed to delete announcement");
    }
  };

  // Attendance: load session attendance for a specific session
  const loadSessionAttendance = async (sessionId) => {
    try {
      setAttendanceLoading(true);
      const res = await getSessionAttendance(sessionId);
      const records = res.data.attendance || [];
      const map = {};
      records.forEach((r) => {
        map[r.student?._id || r.student] = r.status;
      });
      setSessionAttendance(map);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load attendance");
    } finally {
      setAttendanceLoading(false);
    }
  };

  const handleSelectSession = async (sessionId) => {
    setSelectedSessionId(sessionId);
    await loadSessionAttendance(sessionId);
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!newSession.title.trim() || !newSession.startTime || !newSession.endTime) {
      toast.error("Title, start time and end time are required");
      return;
    }
    setCreatingSession(true);
    try {
      await createSession(batchId, newSession);
      toast.success("Session created");
      setNewSession({ title: "", startTime: "", endTime: "", location: "" });
      const res = await getSessions(batchId);
      setSessions(res.data.sessions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create session");
    } finally {
      setCreatingSession(false);
    }
  };

  const handleAttendanceChange = (studentId, status) => {
    setSessionAttendance((prev) => ({ ...prev, [studentId]: status }));
  };

  const handleSaveAttendance = async () => {
    if (!selectedSessionId) return;
    try {
      const records = students.map((s) => ({
        studentId: s._id,
        status: sessionAttendance[s._id] || "present",
      }));
      await markAttendance(selectedSessionId, records);
      toast.success("Attendance saved");
      await loadSessionAttendance(selectedSessionId);
      const res = await getSessions(batchId);
      setSessions(res.data.sessions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save attendance");
    }
  };

  const handleDeleteSession = async (sessionId) => {
    if (!window.confirm("Delete this session?")) return;
    try {
      await deleteSession(sessionId);
      toast.success("Session deleted");
      if (selectedSessionId === sessionId) {
        setSelectedSessionId(null);
        setSessionAttendance({});
      }
      const res = await getSessions(batchId);
      setSessions(res.data.sessions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete session");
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
            className="text-indigo-600 hover:text-indigo-800"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: "announcements", label: "Announcements", icon: Bell, count: announcements.length },
    { id: "materials", label: "Materials", icon: FileText, count: materials.length },
    { id: "quizzes", label: "Quizzes", icon: ClipboardList, count: quizzes.length },
    { id: "attendance", label: "Attendance", icon: Calendar, count: sessions.length },
    { id: "community", label: "Community", icon: MessageSquare, count: messages.length },
  ];

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <button
          onClick={() => navigate("/dashboard")}
          className="mb-4 flex items-center text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </button>

        {/* Batch Header */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{batch.name}</h1>
              <p className="text-gray-600 mb-4">{batch.description || "No description"}</p>
            </div>
            <div className="flex gap-4">
              <div className="bg-indigo-50 p-4 rounded-lg">
                <span className="text-sm font-medium text-gray-700 block mb-1">Join Code</span>
                <code className="text-2xl font-bold text-indigo-600 tracking-wider">{batch.joinCode}</code>
              </div>
              <button
                onClick={() => setShowCRModal(true)}
                className="bg-emerald-50 hover:bg-emerald-100 p-4 rounded-lg border border-emerald-200 transition"
                title="Select Class Representatives"
              >
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-600" />
                  <div className="text-left">
                    <span className="text-xs font-medium text-gray-700 block">Class Representatives</span>
                    <span className="text-sm font-bold text-emerald-600">
                      {crIds.length}/2 Selected
                    </span>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        <div className={`grid grid-cols-1 gap-6 ${activeTab === "community" ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          {/* Main Content */}
          <div className={activeTab === "community" ? "lg:col-span-3" : "lg:col-span-2"}>
            <div className="bg-white rounded-lg shadow-md overflow-hidden">
              {/* Tabs */}
              <div className="border-b border-gray-200">
                <div className="flex">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-2 px-6 py-4 text-sm font-medium border-b-2 transition ${
                        activeTab === tab.id
                          ? "border-indigo-500 text-indigo-600"
                          : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                      }`}
                    >
                      <tab.icon className="w-4 h-4" />
                      {tab.label}
                      {tab.count > 0 && (
                        <span className={`px-2 py-0.5 text-xs rounded-full ${
                          activeTab === tab.id
                            ? "bg-indigo-100 text-indigo-700"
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
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-xl font-bold text-gray-900">Announcements</h2>
                      <button
                        onClick={() => setShowAnnouncementModal(true)}
                        className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-indigo-700 text-sm"
                      >
                        <Plus className="w-4 h-4" />
                        New Announcement
                      </button>
                    </div>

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
                                ? "border-indigo-300 bg-indigo-50"
                                : "border-gray-200"
                            }`}
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2">
                                {announcement.isPinned && (
                                  <Pin className="w-4 h-4 text-indigo-600" />
                                )}
                                <h3 className="font-semibold text-gray-900">
                                  {announcement.title}
                                </h3>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-gray-500">
                                  {formatDate(announcement.createdAt)}
                                </span>
                                <button
                                  onClick={() => handleDeleteAnnouncement(announcement._id)}
                                  className="text-red-500 hover:text-red-700"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            <p className="text-gray-700 whitespace-pre-wrap">
                              {announcement.content}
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
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-xl font-bold text-gray-900">Materials</h2>
                      <button
                        onClick={() => setShowMaterialModal(true)}
                        className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-indigo-700 text-sm"
                      >
                        <Plus className="w-4 h-4" />
                        Upload Material
                      </button>
                    </div>

                    {materials.length === 0 ? (
                      <div className="text-center py-12">
                        <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-500">No materials uploaded yet</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {materials.map((material) => (
                          <div
                            key={material._id}
                            className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  {material.type === "note" && <FileText className="w-5 h-5 text-purple-600" />}
                                  {material.type === "assignment" && <Edit className="w-5 h-5 text-green-600" />}
                                  {material.type === "link" && <LinkIcon className="w-5 h-5 text-blue-600" />}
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
                                  <p className="text-gray-600 text-sm mb-2">{material.description}</p>
                                )}
                                
                                {/* PDF Download for notes and assignments */}
                                {material.fileUrl && (material.type === "note" || material.type === "assignment") && (
                                  <div className="flex items-center gap-4 mt-2">
                                    <a
                                      href={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}${material.fileUrl}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-800 text-sm"
                                    >
                                      <Download className="w-4 h-4" />
                                      View/Download PDF
                                    </a>
                                    {material.fileName && (
                                      <span className="text-xs text-gray-500">
                                        ({material.fileName})
                                      </span>
                                    )}
                                  </div>
                                )}
                                
                                {/* Due date for assignments */}
                                {material.type === "assignment" && material.dueDate && (
                                  <div className={`mt-2 inline-flex items-center gap-2 text-sm px-3 py-1 rounded-full ${
                                    new Date(material.dueDate) < new Date() 
                                      ? "bg-red-100 text-red-700" 
                                      : "bg-orange-100 text-orange-700"
                                  }`}>
                                    <Calendar className="w-4 h-4" />
                                    Due: {new Date(material.dueDate).toLocaleString()}
                                    {new Date(material.dueDate) < new Date() && " (Overdue)"}
                                  </div>
                                )}

                                {/* View Submissions button for assignments */}
                                {material.type === "assignment" && (
                                  <div className="mt-3">
                                    <button
                                      onClick={async () => {
                                        setSelectedAssignment(material);
                                        setShowSubmissionsModal(true);
                                        try {
                                          const res = await getAssignmentSubmissions(material._id);
                                          setSubmissions(res.data.submissions || []);
                                          setSubmissionStats(res.data.stats || null);
                                        } catch (err) {
                                          toast.error("Failed to load submissions");
                                        }
                                      }}
                                      className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 text-sm font-medium"
                                    >
                                      <CheckCircle className="w-4 h-4" />
                                      View Submissions
                                    </button>
                                  </div>
                                )}
                                
                                {/* Link URL */}
                                {material.type === "link" && material.linkUrl && (
                                  <a
                                    href={material.linkUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-2 inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 text-sm"
                                  >
                                    <LinkIcon className="w-4 h-4" />
                                    {material.linkUrl.length > 50 
                                      ? material.linkUrl.substring(0, 50) + "..." 
                                      : material.linkUrl}
                                  </a>
                                )}
                              </div>
                              <button
                                onClick={() => handleDeleteMaterial(material._id)}
                                className="text-red-600 hover:text-red-800 ml-4"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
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
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      {/* Create session */}
                      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm lg:col-span-1">
                        <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-indigo-600" />
                          Add Session
                        </h3>
                        <form className="space-y-3" onSubmit={handleCreateSession}>
                          <div>
                            <label className="text-sm text-gray-700 mb-1 block">Title *</label>
                            <input
                              type="text"
                              required
                              value={newSession.title}
                              onChange={(e) => setNewSession({ ...newSession, title: e.target.value })}
                              className="w-full border border-gray-300 rounded-lg px-3 py-2"
                              placeholder="Lecture / Lab / Tutorial"
                            />
                          </div>
                          <div>
                            <label className="text-sm text-gray-700 mb-1 block">Start Time *</label>
                            <input
                              type="datetime-local"
                              required
                              value={newSession.startTime}
                              onChange={(e) => setNewSession({ ...newSession, startTime: e.target.value })}
                              className="w-full border border-gray-300 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="text-sm text-gray-700 mb-1 block">End Time *</label>
                            <input
                              type="datetime-local"
                              required
                              value={newSession.endTime}
                              onChange={(e) => setNewSession({ ...newSession, endTime: e.target.value })}
                              className="w-full border border-gray-300 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="text-sm text-gray-700 mb-1 block">Location</label>
                            <input
                              type="text"
                              value={newSession.location}
                              onChange={(e) => setNewSession({ ...newSession, location: e.target.value })}
                              className="w-full border border-gray-300 rounded-lg px-3 py-2"
                              placeholder="Room / Online link"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={creatingSession}
                            className="w-full bg-indigo-600 text-white py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-60"
                          >
                            {creatingSession ? "Creating..." : "Create Session"}
                          </button>
                        </form>
                      </div>

                      {/* Sessions list */}
                      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm lg:col-span-2">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-indigo-600" />
                            Timetable
                          </h3>
                          <button
                            onClick={async () => {
                              setSessionsLoading(true);
                              try {
                                const res = await getSessions(batchId);
                                setSessions(res.data.sessions || []);
                              } catch {
                                toast.error("Failed to refresh sessions");
                              } finally {
                                setSessionsLoading(false);
                              }
                            }}
                            className="text-sm text-indigo-600 hover:text-indigo-800"
                          >
                            Refresh
                          </button>
                        </div>
                        {sessionsLoading ? (
                          <div className="py-6 text-center text-gray-500 text-sm">Loading sessions...</div>
                        ) : sessions.length === 0 ? (
                          <div className="py-6 text-center text-gray-500 text-sm">No sessions yet</div>
                        ) : (
                          <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                            {sessions.map((session) => (
                              <div
                                key={session._id}
                                className={`border rounded-lg p-3 flex items-start justify-between ${
                                  selectedSessionId === session._id ? "border-indigo-300 bg-indigo-50" : "border-gray-200"
                                }`}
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
                                  {session.attendanceCounts && (
                                    <p className="text-xs text-gray-500 mt-1">
                                      Present: {session.attendanceCounts.present} • Absent: {session.attendanceCounts.absent} • Late: {session.attendanceCounts.late} • Excused: {session.attendanceCounts.excused}
                                    </p>
                                  )}
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleSelectSession(session._id)}
                                    className="text-indigo-600 hover:text-indigo-800 text-sm"
                                  >
                                    Attendance
                                  </button>
                                  <button
                                    onClick={() => handleDeleteSession(session._id)}
                                    className="text-red-600 hover:text-red-800 text-sm"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Attendance marking */}
                    {selectedSessionId && (
                      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-lg font-semibold text-gray-900">Mark Attendance</h3>
                          <button
                            onClick={handleSaveAttendance}
                            className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 text-sm font-medium"
                          >
                            Save Attendance
                          </button>
                        </div>
                        {attendanceLoading ? (
                          <div className="py-4 text-gray-500 text-sm">Loading attendance...</div>
                        ) : students.length === 0 ? (
                          <div className="py-4 text-gray-500 text-sm">No students enrolled yet.</div>
                        ) : (
                          <div className="space-y-3">
                            {students.map((student) => (
                              <div
                                key={student._id}
                                className="flex items-center justify-between border border-gray-200 rounded-lg p-3"
                              >
                                <div>
                                  <p className="font-medium text-gray-900">{student.name}</p>
                                  <p className="text-xs text-gray-500">{student.email}</p>
                                </div>
                                <select
                                  value={sessionAttendance[student._id] || "present"}
                                  onChange={(e) => handleAttendanceChange(student._id, e.target.value)}
                                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                >
                                  <option value="present">Present</option>
                                  <option value="absent">Absent</option>
                                  <option value="late">Late</option>
                                  <option value="excused">Excused</option>
                                </select>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

            {/* Community Tab */}
            {activeTab === "community" && (
              <div className="flex flex-col h-[600px] border border-gray-200 rounded-lg overflow-hidden bg-white">
                {selectedStudentId ? (
                  <>
                    {/* Chat Header */}
                    <div className="bg-indigo-600 text-white p-4 border-b border-indigo-700">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-500 rounded-full flex items-center justify-center text-white font-semibold">
                          {students.find(s => s._id === selectedStudentId)?.name.charAt(0).toUpperCase() || "S"}
                        </div>
                        <div>
                          <p className="font-semibold">
                            {students.find(s => s._id === selectedStudentId)?.name || "Student"}
                          </p>
                          <p className="text-xs text-indigo-100">
                            {students.find(s => s._id === selectedStudentId)?.email || ""}
                          </p>
                        </div>
                      </div>
                    </div>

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
                            const isTeacher = msg.senderRole === "teacher";
                            return (
                              <div
                                key={msg._id}
                                className={`flex ${isTeacher ? "justify-end" : "justify-start"}`}
                              >
                                <div
                                  className={`max-w-[70%] p-3 rounded-lg ${
                                    isTeacher 
                                      ? "bg-indigo-600 text-white rounded-br-none" 
                                      : "bg-white text-gray-900 rounded-bl-none border border-gray-200"
                                  }`}
                                >
                                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                                  <span className={`text-xs mt-1 block ${
                                    isTeacher ? "text-indigo-100" : "text-gray-500"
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
                        className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        placeholder="Type a message..."
                      />
                      <button
                        type="submit"
                        className="px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-2"
                      >
                        <Send className="w-4 h-4" />
                        Send
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                      <p className="text-gray-500">Select a student from the list to start chatting</p>
                    </div>
                  </div>
                )}
              </div>
            )}

                {/* Quizzes Tab */}
                {activeTab === "quizzes" && (
                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-xl font-bold text-gray-900">Quizzes</h2>
                      <Link
                        to={`/batches/${batchId}/quizzes`}
                        className="bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-indigo-700 text-sm"
                      >
                        <Plus className="w-4 h-4" />
                        Manage Quizzes
                      </Link>
                    </div>

                    {quizzes.length === 0 ? (
                      <div className="text-center py-12">
                        <ClipboardList className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-500 mb-4">No quizzes created yet</p>
                        <Link
                          to={`/batches/${batchId}/quizzes`}
                          className="text-indigo-600 hover:text-indigo-800 font-medium"
                        >
                          Create your first quiz →
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {quizzes.map((quiz) => (
                          <div
                            key={quiz._id}
                            className="border border-gray-200 rounded-lg p-4"
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <div className="flex items-center gap-2 mb-1">
                                  <h3 className="font-semibold text-gray-900">{quiz.title}</h3>
                                  <span className={`px-2 py-0.5 text-xs rounded-full ${
                                    quiz.isActive 
                                      ? "bg-green-100 text-green-700" 
                                      : "bg-gray-100 text-gray-600"
                                  }`}>
                                    {quiz.isActive ? "Active" : "Inactive"}
                                  </span>
                                </div>
                                <p className="text-sm text-gray-500">
                                  {quiz.questions?.length || 0} Questions • Pass: {quiz.passingScore}%
                                </p>
                              </div>
                              <Link
                                to={`/batches/${batchId}/quizzes`}
                                className="text-indigo-600 hover:text-indigo-800 text-sm font-medium"
                              >
                                Manage →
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

          {/* Students Sidebar - WhatsApp-like for Community, Simple list for others */}
          {activeTab === "community" ? (
            <div className="bg-white rounded-lg shadow-md overflow-hidden flex flex-col h-[600px]">
              <div className="p-4 border-b border-gray-200 bg-indigo-50">
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-600" />
                  Students ({students.length})
                </h2>
              </div>
              <div className="flex-1 overflow-y-auto">
                {students.length === 0 ? (
                  <div className="text-center py-8 px-4">
                    <p className="text-gray-500 text-sm">No students enrolled yet</p>
                    <p className="text-gray-400 text-xs mt-2">Share the join code with your students</p>
                  </div>
                ) : (
                  <div>
                    {students.map((student) => {
                      const isActive = selectedStudentId === student._id;
                      return (
                        <button
                          key={student._id}
                          onClick={() => {
                            setSelectedStudentId(student._id);
                            fetchMessages(student._id);
                          }}
                          className={`w-full flex items-center gap-3 p-4 border-b border-gray-100 text-left transition ${
                            isActive
                              ? "bg-indigo-50 border-l-4 border-l-indigo-600"
                              : "hover:bg-gray-50"
                          }`}
                        >
                          <div className="w-12 h-12 bg-indigo-600 rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0">
                            {student.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-gray-900 truncate">{student.name}</p>
                            <p className="text-sm text-gray-600 truncate">{student.email}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {crIds.includes(student._id) && (
                              <span className="bg-emerald-100 text-emerald-700 text-xs font-medium px-2 py-1 rounded-full">
                                CR
                              </span>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowStudentContactModal(true);
                                setSelectedStudentContact(student);
                              }}
                              className="p-1 hover:bg-indigo-100 rounded transition"
                              title="View contact details"
                            >
                              <UserIcon className="w-4 h-4 text-indigo-600" />
                            </button>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow-md p-6 h-fit">
              <div className="flex items-center gap-2 mb-4">
                <Users className="w-6 h-6 text-indigo-600" />
                <h2 className="text-xl font-bold text-gray-900">Students</h2>
                <span className="bg-indigo-100 text-indigo-800 text-sm font-medium px-2 py-1 rounded">
                  {students.length}
                </span>
              </div>

              {students.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-500 text-sm">No students enrolled yet</p>
                  <p className="text-gray-400 text-xs mt-2">Share the join code with your students</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {students.map((student) => (
                    <div
                      key={student._id}
                      className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 bg-gray-50"
                    >
                      <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center text-white font-semibold">
                        {student.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-gray-900 truncate">{student.name}</p>
                        <p className="text-sm text-gray-600 truncate">{student.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {crIds.includes(student._id) && (
                          <span className="bg-emerald-100 text-emerald-700 text-xs font-medium px-2 py-1 rounded-full">
                            CR
                          </span>
                        )}
                        <button
                          onClick={() => {
                            setShowStudentContactModal(true);
                            setSelectedStudentContact(student);
                          }}
                          className="p-1 hover:bg-indigo-100 rounded transition"
                          title="View contact details"
                        >
                          <UserIcon className="w-4 h-4 text-indigo-600" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Upload Material Modal */}
      {showMaterialModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Upload Material</h2>
              <button
                onClick={() => {
                  setShowMaterialModal(false);
                  setNewMaterial({ title: "", description: "", type: "note", linkUrl: "", dueDate: "" });
                  setSelectedFile(null);
                }}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUploadMaterial} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Title *</label>
                <input
                  type="text"
                  required
                  value={newMaterial.title}
                  onChange={(e) => setNewMaterial({ ...newMaterial, title: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Enter material title"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Type *</label>
                <select
                  required
                  value={newMaterial.type}
                  onChange={(e) => {
                    setNewMaterial({ ...newMaterial, type: e.target.value, linkUrl: "", dueDate: "" });
                    setSelectedFile(null);
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="note">📝 Notes (PDF)</option>
                  <option value="assignment">📋 Assignment (PDF)</option>
                  <option value="link">🔗 Link (URL)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                <textarea
                  value={newMaterial.description}
                  onChange={(e) => setNewMaterial({ ...newMaterial, description: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  rows="2"
                  placeholder="Optional description"
                />
              </div>

              {/* PDF Upload for Notes and Assignments */}
              {(newMaterial.type === "note" || newMaterial.type === "assignment") && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    PDF File *
                  </label>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(e) => setSelectedFile(e.target.files[0])}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                  />
                  {selectedFile && (
                    <p className="mt-2 text-sm text-gray-600">
                      Selected: {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                    </p>
                  )}
                </div>
              )}

              {/* Due Date for Assignments */}
              {newMaterial.type === "assignment" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <Calendar className="w-4 h-4 inline mr-1" />
                    Due Date *
                  </label>
                  <input
                    type="datetime-local"
                    value={newMaterial.dueDate}
                    onChange={(e) => setNewMaterial({ ...newMaterial, dueDate: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    min={new Date().toISOString().slice(0, 16)}
                  />
                </div>
              )}

              {/* URL for Links */}
              {newMaterial.type === "link" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <LinkIcon className="w-4 h-4 inline mr-1" />
                    URL *
                  </label>
                  <input
                    type="url"
                    value={newMaterial.linkUrl}
                    onChange={(e) => setNewMaterial({ ...newMaterial, linkUrl: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="https://example.com/resource"
                  />
                </div>
              )}

              <div className="flex gap-3 justify-end pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowMaterialModal(false);
                    setNewMaterial({ title: "", description: "", type: "note", linkUrl: "", dueDate: "" });
                    setSelectedFile(null);
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  Upload
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Announcement Modal */}
      {showAnnouncementModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">New Announcement</h2>
              <button
                onClick={() => {
                  setShowAnnouncementModal(false);
                  setNewAnnouncement({ title: "", content: "", isPinned: false });
                }}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAnnouncement} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Title *</label>
                <input
                  type="text"
                  required
                  value={newAnnouncement.title}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Announcement title"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Content *</label>
                <textarea
                  required
                  value={newAnnouncement.content}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  rows="4"
                  placeholder="Write your announcement here..."
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isPinned"
                  checked={newAnnouncement.isPinned}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, isPinned: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                />
                <label htmlFor="isPinned" className="text-sm text-gray-700">
                  Pin this announcement
                </label>
              </div>
              <div className="flex gap-3 justify-end pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAnnouncementModal(false);
                    setNewAnnouncement({ title: "", content: "", isPinned: false });
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CR Selection Modal */}
      {showCRModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Select Class Representatives</h2>
                <p className="text-sm text-gray-500 mt-1">Choose up to 2 students as CRs (currently {crIds.length}/2 selected)</p>
              </div>
              <button
                onClick={() => setShowCRModal(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {students.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">No students enrolled yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {students.map((student) => {
                    const isSelected = crIds.includes(student._id);
                    return (
                      <label
                        key={student._id}
                        className={`flex items-center gap-3 p-4 rounded-lg border cursor-pointer transition ${
                          isSelected
                            ? "border-indigo-300 bg-indigo-50"
                            : "border-gray-200 bg-white hover:bg-gray-50"
                        } ${crIds.length >= 2 && !isSelected ? "opacity-60" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (!e.target.checked) {
                              toggleCR(student._id);
                            } else {
                              if (crIds.length >= 2) {
                                toast.warn("You can select only two CRs");
                                return;
                              }
                              toggleCR(student._id);
                            }
                          }}
                          className="h-5 w-5 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                        />
                        <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0">
                          {student.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-gray-900">{student.name}</p>
                          <p className="text-sm text-gray-600 truncate">{student.email}</p>
                        </div>
                        {isSelected && (
                          <span className="bg-emerald-100 text-emerald-700 text-xs font-medium px-3 py-1 rounded-full">
                            Selected as CR
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => setShowCRModal(false)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Contact Details Modal */}
      {showStudentContactModal && selectedStudentContact && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-indigo-600" />
                Student Contact Information
              </h2>
              <button
                onClick={() => {
                  setShowStudentContactModal(false);
                  setSelectedStudentContact(null);
                }}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
                <div className="w-12 h-12 bg-indigo-600 rounded-full flex items-center justify-center text-white font-semibold">
                  {selectedStudentContact.name?.charAt(0).toUpperCase() || "S"}
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{selectedStudentContact.name || "N/A"}</p>
                  <p className="text-sm text-gray-500">Student</p>
                </div>
              </div>
              
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg">
                  <Mail className="w-5 h-5 text-indigo-600" />
                  <div className="flex-1">
                    <p className="text-xs text-gray-500 mb-1">Email</p>
                    <a href={`mailto:${selectedStudentContact.email}`} className="text-indigo-600 hover:text-indigo-800 hover:underline font-medium">
                      {selectedStudentContact.email || "N/A"}
                    </a>
                  </div>
                </div>
                
                {selectedStudentContact.phone ? (
                  <div className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg">
                    <Phone className="w-5 h-5 text-indigo-600" />
                    <div className="flex-1">
                      <p className="text-xs text-gray-500 mb-1">Phone</p>
                      <a href={`tel:${selectedStudentContact.phone}`} className="text-indigo-600 hover:text-indigo-800 hover:underline font-medium">
                        {selectedStudentContact.phone}
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                    <Phone className="w-5 h-5 text-gray-400" />
                    <div className="flex-1">
                      <p className="text-xs text-gray-500 mb-1">Phone</p>
                      <p className="text-gray-400 font-medium">Not provided</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => {
                  setShowStudentContactModal(false);
                  setSelectedStudentContact(null);
                }}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submissions Grading Modal */}
      {showSubmissionsModal && selectedAssignment && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Assignment Submissions</h2>
                <p className="text-sm text-gray-500 mt-1">{selectedAssignment.title}</p>
              </div>
              <button
                onClick={() => {
                  setShowSubmissionsModal(false);
                  setSelectedAssignment(null);
                  setSubmissions([]);
                  setSubmissionStats(null);
                }}
                className="text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submissionStats && (
              <div className="p-4 bg-gray-50 border-b border-gray-200">
                <div className="grid grid-cols-4 gap-4">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-indigo-600">{submissionStats.total}</p>
                    <p className="text-xs text-gray-600">Total Students</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-green-600">{submissionStats.submitted}</p>
                    <p className="text-xs text-gray-600">Submitted</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-yellow-600">{submissionStats.pending}</p>
                    <p className="text-xs text-gray-600">Pending</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-blue-600">{submissionStats.graded}</p>
                    <p className="text-xs text-gray-600">Graded</p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6">
              <div className="space-y-4">
                {submissions.map((submission) => (
                  <div
                    key={submission._id}
                    className="border border-gray-200 rounded-lg p-4"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-semibold text-gray-900">{submission.student.name}</h4>
                          {submission.isLate && (
                            <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded">Late</span>
                          )}
                          {submission.grade !== null && (
                            <span className={`text-xs px-2 py-1 rounded font-medium ${
                              submission.grade >= 70 ? "bg-green-100 text-green-700" :
                              submission.grade >= 50 ? "bg-yellow-100 text-yellow-700" :
                              "bg-red-100 text-red-700"
                            }`}>
                              Grade: {submission.grade}%
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">{submission.student.email}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          Submitted: {new Date(submission.submittedAt).toLocaleString()}
                        </p>
                        {submission.fileName && (
                          <div className="mt-2">
                            <a
                              href={`${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}${submission.fileUrl}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-800 text-sm"
                            >
                              <Download className="w-4 h-4" />
                              {submission.fileName}
                            </a>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Grading Form */}
                    <div className="border-t border-gray-200 pt-3 mt-3">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Grade (0-100)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={gradingSubmissions[submission._id]?.grade ?? (submission.grade ?? "")}
                            onChange={(e) => {
                              setGradingSubmissions({
                                ...gradingSubmissions,
                                [submission._id]: {
                                  grade: e.target.value,
                                  feedback: gradingSubmissions[submission._id]?.feedback ?? submission.feedback ?? ""
                                }
                              });
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            placeholder="Enter grade"
                          />
                        </div>
                        <div className="flex items-end">
                          <button
                            onClick={async () => {
                              const gradeData = gradingSubmissions[submission._id];
                              if (!gradeData || gradeData.grade === "" || gradeData.grade === null) {
                                toast.error("Please enter a grade");
                                return;
                              }
                              setSavingGrade({ ...savingGrade, [submission._id]: true });
                              try {
                                await gradeSubmission(
                                  submission._id,
                                  Number(gradeData.grade),
                                  gradeData.feedback || ""
                                );
                                toast.success("Grade saved successfully!");
                                // Reload submissions
                                const res = await getAssignmentSubmissions(selectedAssignment._id);
                                setSubmissions(res.data.submissions || []);
                                setSubmissionStats(res.data.stats || null);
                              } catch (err) {
                                toast.error(err.response?.data?.message || "Failed to save grade");
                              } finally {
                                setSavingGrade({ ...savingGrade, [submission._id]: false });
                              }
                            }}
                            disabled={savingGrade[submission._id]}
                            className="w-full bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 text-sm font-medium"
                          >
                            {savingGrade[submission._id] ? "Saving..." : "Save Grade"}
                          </button>
                        </div>
                      </div>
                      <div className="mt-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Feedback
                        </label>
                        <textarea
                          value={gradingSubmissions[submission._id]?.feedback ?? (submission.feedback ?? "")}
                          onChange={(e) => {
                            setGradingSubmissions({
                              ...gradingSubmissions,
                              [submission._id]: {
                                grade: gradingSubmissions[submission._id]?.grade ?? submission.grade ?? "",
                                feedback: e.target.value
                              }
                            });
                          }}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                          rows="3"
                          placeholder="Enter feedback for student..."
                        />
                      </div>
                      {submission.gradedBy && submission.gradedAt && (
                        <p className="text-xs text-gray-500 mt-2">
                          Graded by {submission.gradedBy.name} on {new Date(submission.gradedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                ))}

                {submissionStats?.studentsWithoutSubmission && submissionStats.studentsWithoutSubmission.length > 0 && (
                  <div className="mt-4">
                    <h4 className="font-semibold text-gray-900 mb-2">Students Who Haven't Submitted</h4>
                    <div className="space-y-2">
                      {submissionStats.studentsWithoutSubmission.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-sm text-gray-600 p-2 bg-gray-50 rounded">
                          <XCircle className="w-4 h-4 text-red-500" />
                          <span>{item.student.name}</span>
                          <span className="text-gray-400">({item.student.email})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BatchDetail;
