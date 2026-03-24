import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import Loader from "../components/Loader.jsx";
import { getQuizById, submitQuiz, getQuizResult } from "../api/quizApi.js";
import { CheckCircle, XCircle, ArrowLeft, Clock, AlertCircle, AlertTriangle } from "lucide-react";
import { toast } from "react-toastify";

export default function Quiz() {
  const { quizId } = useParams();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null);
  const [selected, setSelected] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [detailedResult, setDetailedResult] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [error, setError] = useState("");
  const [startTime, setStartTime] = useState(null);
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [timeExpired, setTimeExpired] = useState(false);
  
  // Refs to access latest state in timer callback
  const quizRef = useRef(null);
  const selectedRef = useRef({});
  const submittingRef = useRef(false);
  const resultRef = useRef(null);

  // Keep refs in sync with state
  useEffect(() => {
    quizRef.current = quiz;
  }, [quiz]);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    submittingRef.current = submitting;
  }, [submitting]);

  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  useEffect(() => {
    const fetchQuiz = async () => {
      try {
        setLoading(true);
        const data = await getQuizById(quizId);
        setQuiz(data.quiz);
        setSelected({});
        setResult(null);
        setStartTime(Date.now());
        
        // Set timer if quiz has time limit
        if (data.quiz.timeLimit) {
          setTimeRemaining(data.quiz.timeLimit * 60); // Convert minutes to seconds
        }
      } catch (err) {
        console.error("Quiz load failed:", err);
        setError(err.response?.data?.message || "Failed to load quiz.");
      } finally {
        setLoading(false);
      }
    };

    fetchQuiz();
  }, [quizId]);

  // Auto-submit function using refs to access latest state
  const handleAutoSubmit = useCallback(async () => {
    const currentQuiz = quizRef.current;
    const currentSelected = selectedRef.current;
    
    if (!currentQuiz || submittingRef.current || resultRef.current) return;
    
    setTimeExpired(true);
    submittingRef.current = true;
    setSubmitting(true);
    
    // Count unanswered questions
    const unansweredCount = currentQuiz.questions.filter(
      (question) => currentSelected[question._id] === undefined
    ).length;
    
    toast.warning(
      `⏰ Time's up! Quiz auto-submitted. ${unansweredCount > 0 ? `${unansweredCount} unanswered question(s) marked as incorrect.` : ''}`,
      { autoClose: 5000 }
    );

    try {
      const timeTaken = currentQuiz.timeLimit ? currentQuiz.timeLimit * 60 : null;
      
      // Map all questions, unanswered ones get -1 (will be counted as wrong)
      const answers = currentQuiz.questions.map((question) => ({
        questionId: question._id,
        selectedOption: currentSelected[question._id] ?? -1, // -1 for unanswered
      }));

      const data = await submitQuiz(quizId, answers, timeTaken);
      setResult(data.result);
    } catch (err) {
      console.error("Quiz auto-submission failed:", err);
      toast.error(err.response?.data?.message || "Failed to submit quiz.");
    } finally {
      setSubmitting(false);
      submittingRef.current = false;
    }
  }, [quizId]);

  // Timer countdown
  useEffect(() => {
    if (timeRemaining === null || timeRemaining <= 0 || result || timeExpired) return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleAutoSubmit(); // Auto-submit when time runs out
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeRemaining, result, timeExpired, handleAutoSubmit]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleSelect = (questionId, optionIndex) => {
    if (timeExpired) return; // Don't allow selection after time expires
    setSelected((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  const handleSubmit = async (isManual = true) => {
    if (!quiz || submitting) return;

    const unanswered = quiz.questions.filter(
      (question) => selected[question._id] === undefined
    );

    // Only check for unanswered if manual submit and time hasn't expired
    if (isManual && unanswered.length > 0 && !timeExpired) {
      toast.warning(`Please answer all questions before submitting. (${unanswered.length} unanswered)`);
      return;
    }

    try {
      setSubmitting(true);
      const timeTaken = startTime ? Math.round((Date.now() - startTime) / 1000) : null;
      
      // Map all questions, unanswered ones get -1 (will be counted as wrong)
      const answers = quiz.questions.map((question) => ({
        questionId: question._id,
        selectedOption: selected[question._id] ?? -1, // -1 for unanswered = 0 score
      }));

      const data = await submitQuiz(quizId, answers, timeTaken);
      setResult(data.result);
      
      // Fetch detailed results if attemptId is available
      if (data.result?.attemptId) {
        try {
          const detailedData = await getQuizResult(quizId, data.result.attemptId);
          setDetailedResult(detailedData);
        } catch (err) {
          console.error("Failed to fetch detailed results:", err);
        }
      }
      
      if (isManual) {
        toast.success(data.message);
      }
    } catch (err) {
      console.error("Quiz submission failed:", err);
      toast.error(err.response?.data?.message || "Failed to submit quiz.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="mx-auto max-w-4xl">
        {loading ? (
          <Loader text="Loading quiz..." />
        ) : (
          <>
            {error && (
              <div className="mt-6 text-center">
                <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
                <p className="text-red-600">{error}</p>
                <button
                  onClick={() => navigate(-1)}
                  className="mt-4 inline-flex items-center gap-2 text-emerald-600 hover:text-emerald-800"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Go Back
                </button>
              </div>
            )}

            {!quiz && !error && (
              <div className="mt-6 text-center">
                <p className="text-gray-500">Quiz not found.</p>
                <button
                  onClick={() => navigate(-1)}
                  className="mt-4 inline-flex items-center gap-2 text-emerald-600 hover:text-emerald-800"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Go Back
                </button>
              </div>
            )}

            {quiz && (
              <>
                {/* Quiz Header */}
                <div className="mb-8">
                  <button
                    onClick={() => navigate(-1)}
                    className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Batch
                  </button>
                  
                  <h1 className="text-4xl font-extrabold text-gray-900">
                    {quiz.title || "Quiz"}
                  </h1>
                  {quiz.description && (
                    <p className="mt-2 text-gray-600">{quiz.description}</p>
                  )}
                  <p className="mt-2 text-lg text-gray-500">
                    You need at least <span className="font-bold text-emerald-600">{quiz.passingScore ?? 60}%</span> to pass.
                  </p>

                  {/* Timer */}
                  {timeRemaining !== null && !result && (
                    <div className={`mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg ${
                      timeRemaining < 60 ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"
                    }`}>
                      <Clock className="w-5 h-5" />
                      <span className="font-bold text-xl">{formatTime(timeRemaining)}</span>
                    </div>
                  )}
                </div>

                {/* Quiz Result */}
                {result ? (
                  <div className="space-y-6">
                    {/* Result Summary */}
                    <div className="bg-white rounded-xl p-8 text-center shadow-lg border border-gray-200">
                      <div className="flex justify-center items-center mb-4">
                        {result.passed ? (
                          <CheckCircle className="w-16 h-16 text-green-500 mr-3" />
                        ) : (
                          <XCircle className="w-16 h-16 text-red-500 mr-3" />
                        )}
                      </div>
                      
                      <p className="text-4xl font-bold text-gray-900 mb-2">
                        Score: {result.score} / {result.total}
                      </p>
                      
                      <p className="text-2xl text-gray-600">
                        Percentage: <span className="font-extrabold text-3xl">{result.percentage}%</span>
                      </p>

                      {/* Show unanswered info if time expired */}
                      {timeExpired && result.unansweredCount > 0 && (
                        <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-lg inline-flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-orange-500" />
                          <span className="text-orange-700 text-sm">
                            {result.unansweredCount} question(s) were not answered and counted as incorrect
                          </span>
                        </div>
                      )}
                      
                      <p className={`mt-4 text-lg font-medium ${result.passed ? "text-green-600" : "text-red-600"}`}>
                        {result.passed 
                          ? "🎉 Congratulations! You passed the quiz!" 
                          : `You need ${result.passingScore}% to pass. Keep studying and try again!`}
                      </p>

                      <div className="mt-8 flex flex-col gap-4 md:flex-row md:justify-center">
                        {detailedResult && (
                          <button
                            onClick={() => setShowDetails(!showDetails)}
                            className="px-8 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-lg font-bold shadow-lg transition"
                          >
                            {showDetails ? "Hide" : "View"} Detailed Results
                          </button>
                        )}
                        
                        <button
                          onClick={() => {
                            setResult(null);
                            setDetailedResult(null);
                            setShowDetails(false);
                            setSelected({});
                            setStartTime(Date.now());
                            setTimeExpired(false);
                            if (quiz.timeLimit) {
                              setTimeRemaining(quiz.timeLimit * 60);
                            }
                          }}
                          className="px-8 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-bold shadow-lg transition"
                        >
                          Retake Quiz
                        </button>
                        
                        <button
                          onClick={() => navigate(-1)}
                          className="px-8 py-3 rounded-lg border border-gray-300 text-gray-700 text-lg font-bold hover:bg-gray-100 transition"
                        >
                          Back to Batch
                        </button>
                      </div>
                    </div>

                    {/* Detailed Results */}
                    {showDetails && detailedResult && (
                      <div className="bg-white rounded-xl p-8 shadow-lg border border-gray-200">
                        <h2 className="text-2xl font-bold text-gray-900 mb-6">Detailed Results</h2>
                        <div className="space-y-6">
                          {detailedResult.detailedAnswers.map((answer, idx) => (
                            <div
                              key={idx}
                              className={`border-2 rounded-lg p-4 ${
                                answer.isCorrect 
                                  ? "border-green-200 bg-green-50" 
                                  : "border-red-200 bg-red-50"
                              }`}
                            >
                              <div className="flex items-start justify-between mb-3">
                                <h3 className="text-lg font-semibold text-gray-900">
                                  Question {answer.questionNumber}: {answer.question}
                                </h3>
                                {answer.isCorrect ? (
                                  <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                                ) : (
                                  <XCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
                                )}
                              </div>
                              
                              <div className="space-y-2">
                                <div>
                                  <p className="text-sm font-medium text-gray-700">Correct Answer:</p>
                                  <p className="text-sm text-green-700 font-semibold bg-white px-3 py-2 rounded border border-green-300">
                                    {answer.correctOption}
                                  </p>
                                </div>
                                
                                {answer.selectedOptionText && (
                                  <div>
                                    <p className="text-sm font-medium text-gray-700">Your Answer:</p>
                                    <p className={`text-sm font-semibold bg-white px-3 py-2 rounded border ${
                                      answer.isCorrect 
                                        ? "text-green-700 border-green-300" 
                                        : "text-red-700 border-red-300"
                                    }`}>
                                      {answer.selectedOptionText}
                                    </p>
                                  </div>
                                )}
                                
                                {answer.isUnanswered && (
                                  <p className="text-sm text-orange-700 font-medium bg-orange-50 px-3 py-2 rounded border border-orange-300">
                                    ⚠️ Question was not answered
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Quiz Questions */}
                    <div className="space-y-6">
                      {quiz.questions.map((question, idx) => (
                        <div
                          key={question._id || idx}
                          className="bg-white rounded-xl p-6 shadow-lg border border-gray-200"
                        >
                          <h3 className="text-xl font-bold text-gray-900 mb-4">
                            <span className="text-emerald-600">Q{idx + 1}.</span> {question.question}
                          </h3>

                          <div className="space-y-3">
                            {question.options.map((option, optionIndex) => (
                              <label
                                key={optionIndex}
                                className={`flex cursor-pointer items-center gap-4 rounded-lg px-4 py-3 transition duration-150 border ${
                                  selected[question._id] === optionIndex
                                    ? "border-emerald-500 bg-emerald-50"
                                    : "border-gray-200 hover:bg-gray-50"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={question._id}
                                  value={optionIndex}
                                  checked={selected[question._id] === optionIndex}
                                  onChange={() => handleSelect(question._id, optionIndex)}
                                  className="h-5 w-5 text-emerald-600 border-gray-300 focus:ring-emerald-500"
                                />
                                <span className="text-gray-700 font-medium">{option}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Progress & Submit */}
                    <div className="mt-8 bg-white rounded-xl p-6 shadow-lg border border-gray-200">
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-gray-600">
                          Answered: {Object.keys(selected).length} / {quiz.questions.length}
                        </span>
                        <div className="w-48 bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-emerald-600 rounded-full h-2 transition-all"
                            style={{
                              width: `${(Object.keys(selected).length / quiz.questions.length) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                      
                      <button
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="w-full py-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xl font-bold shadow-lg transition disabled:opacity-50"
                      >
                        {submitting ? "Submitting..." : "Submit Quiz"}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

