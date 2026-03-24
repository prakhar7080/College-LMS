import Quiz from "../models/Quiz.js";
import QuizAttempt from "../models/QuizAttempt.js";
import Batch from "../models/Batch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";

// Sanitize quiz (hide correct answers when sending to students)
const sanitizeQuiz = (quiz) => ({
  _id: quiz._id,
  title: quiz.title,
  description: quiz.description,
  batch: quiz.batch,
  passingScore: quiz.passingScore,
  timeLimit: quiz.timeLimit,
  isActive: quiz.isActive,
  createdAt: quiz.createdAt,
  questions: quiz.questions.map(({ correctAnswer, ...rest }, idx) => ({
    ...rest,
    _id: rest._id || `q-${idx}`,
  })),
});

// Evaluate quiz answers
const evaluateQuiz = (quiz, answers) => {
  let score = 0;
  let unansweredCount = 0;
  const totalQuestions = quiz.questions.length;
  const evaluatedAnswers = [];

  // Create a map of answers by questionId for easy lookup
  const answerMap = new Map();
  answers.forEach(({ questionId, selectedOption }) => {
    answerMap.set(questionId, selectedOption);
  });

  // Evaluate each question
  quiz.questions.forEach((question) => {
    const questionIdStr = question._id.toString();
    const selectedOption = answerMap.get(questionIdStr);
    
    // Check if question was not answered (undefined or -1)
    const isUnanswered = selectedOption === undefined || selectedOption === -1 || selectedOption === "-1";
    
    if (isUnanswered) {
      unansweredCount += 1;
      evaluatedAnswers.push({
        questionId: question._id,
        selectedOption: -1,
        isCorrect: false,
        isUnanswered: true
      });
    } else {
      const isCorrect = Number(selectedOption) === Number(question.correctAnswer);
      if (isCorrect) score += 1;
      
      evaluatedAnswers.push({
        questionId: question._id,
        selectedOption: Number(selectedOption),
        isCorrect,
        isUnanswered: false
      });
    }
  });

  const percentage = totalQuestions ? Math.round((score / totalQuestions) * 100) : 0;
  const passingScore = quiz.passingScore ?? 60;
  const passed = percentage >= passingScore;

  return { score, totalQuestions, percentage, passed, evaluatedAnswers, unansweredCount };
};

// Create quiz for a batch (Teacher only)
export const createQuiz = async (req, res) => {
  try {
    const { batchId } = req.params;
    const { title, description, questions, passingScore, timeLimit } = req.body;

    if (!title || !questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Title and at least one question are required"
      });
    }

    // Verify batch exists and user is the teacher
    const batch = await Batch.findById(batchId);
    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Batch not found"
      });
    }

    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the batch teacher can create quizzes"
      });
    }

    // Validate questions
    for (const question of questions) {
      if (!question.question || !question.options || question.options.length < 2) {
        return res.status(400).json({
          success: false,
          message: "Each question must have text and at least 2 options"
        });
      }
      if (question.correctAnswer === undefined || question.correctAnswer < 0) {
        return res.status(400).json({
          success: false,
          message: "Each question must have a valid correct answer index"
        });
      }
    }

    const quiz = await Quiz.create({
      title,
      description: description || "",
      batch: batchId,
      questions,
      passingScore: passingScore ?? 60,
      timeLimit: timeLimit || null,
      createdBy: req.user._id
    });

    res.status(201).json({
      success: true,
      message: "Quiz created successfully",
      quiz
    });
  } catch (error) {
    console.error("Create quiz error:", error);
    res.status(500).json({
      success: false,
      message: "Server error creating quiz",
      error: error.message
    });
  }
};

// Get all quizzes for a batch
export const getBatchQuizzes = async (req, res) => {
  try {
    const { batchId } = req.params;

    const batch = await Batch.findById(batchId);
    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Batch not found"
      });
    }

    // Check if user is teacher or enrolled student
    const isTeacher = batch.teacher.toString() === req.user._id.toString();
    const isEnrolled = await BatchEnrollment.exists({
      batch: batchId,
      student: req.user._id
    });

    if (!isTeacher && !isEnrolled) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    const quizzes = await Quiz.find({ batch: batchId })
      .sort({ createdAt: -1 })
      .lean();

    // If student, sanitize quizzes and add attempt info
    if (!isTeacher) {
      const sanitizedQuizzes = await Promise.all(
        quizzes.filter(q => q.isActive).map(async (quiz) => {
          const attempts = await QuizAttempt.find({
            quiz: quiz._id,
            student: req.user._id
          }).sort({ createdAt: -1 }).lean();

          return {
            ...sanitizeQuiz(quiz),
            attemptCount: attempts.length,
            bestScore: attempts.length > 0 ? Math.max(...attempts.map(a => a.percentage)) : null,
            lastAttempt: attempts[0] || null
          };
        })
      );

      return res.json({
        success: true,
        quizzes: sanitizedQuizzes
      });
    }

    res.json({
      success: true,
      quizzes
    });
  } catch (error) {
    console.error("Get batch quizzes error:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching quizzes",
      error: error.message
    });
  }
};

// Get single quiz by ID
export const getQuizById = async (req, res) => {
  try {
    const { quizId } = req.params;

    const quiz = await Quiz.findById(quizId).lean();
    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found"
      });
    }

    const batch = await Batch.findById(quiz.batch);
    const isTeacher = batch.teacher.toString() === req.user._id.toString();
    const isEnrolled = await BatchEnrollment.exists({
      batch: quiz.batch,
      student: req.user._id
    });

    if (!isTeacher && !isEnrolled) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    if (!isTeacher) {
      // Student view - sanitize and add attempt info
      const attempts = await QuizAttempt.find({
        quiz: quizId,
        student: req.user._id
      }).sort({ createdAt: -1 }).lean();

      return res.json({
        success: true,
        quiz: sanitizeQuiz(quiz),
        attemptCount: attempts.length,
        bestScore: attempts.length > 0 ? Math.max(...attempts.map(a => a.percentage)) : null,
        attempts
      });
    }

    // Teacher view - full quiz with all attempts
    const allAttempts = await QuizAttempt.find({ quiz: quizId })
      .populate("student", "name email")
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      quiz,
      attempts: allAttempts
    });
  } catch (error) {
    console.error("Get quiz error:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching quiz",
      error: error.message
    });
  }
};

// Update quiz (Teacher only)
export const updateQuiz = async (req, res) => {
  try {
    const { quizId } = req.params;
    const { title, description, questions, passingScore, timeLimit, isActive } = req.body;

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found"
      });
    }

    const batch = await Batch.findById(quiz.batch);
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the batch teacher can update quizzes"
      });
    }

    if (title) quiz.title = title;
    if (description !== undefined) quiz.description = description;
    if (questions && Array.isArray(questions) && questions.length > 0) {
      quiz.questions = questions;
    }
    if (passingScore !== undefined) quiz.passingScore = passingScore;
    if (timeLimit !== undefined) quiz.timeLimit = timeLimit;
    if (isActive !== undefined) quiz.isActive = isActive;

    await quiz.save();

    res.json({
      success: true,
      message: "Quiz updated successfully",
      quiz
    });
  } catch (error) {
    console.error("Update quiz error:", error);
    res.status(500).json({
      success: false,
      message: "Server error updating quiz",
      error: error.message
    });
  }
};

// Delete quiz (Teacher only)
export const deleteQuiz = async (req, res) => {
  try {
    const { quizId } = req.params;

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found"
      });
    }

    const batch = await Batch.findById(quiz.batch);
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Only the batch teacher can delete quizzes"
      });
    }

    // Delete all attempts for this quiz
    await QuizAttempt.deleteMany({ quiz: quizId });
    await Quiz.findByIdAndDelete(quizId);

    res.json({
      success: true,
      message: "Quiz deleted successfully"
    });
  } catch (error) {
    console.error("Delete quiz error:", error);
    res.status(500).json({
      success: false,
      message: "Server error deleting quiz",
      error: error.message
    });
  }
};

// Submit quiz attempt (Student only)
export const submitQuiz = async (req, res) => {
  try {
    const { quizId } = req.params;
    const { answers, timeTaken } = req.body;

    if (!answers || !Array.isArray(answers)) {
      return res.status(400).json({
        success: false,
        message: "Answers are required"
      });
    }

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found"
      });
    }

    if (!quiz.isActive) {
      return res.status(400).json({
        success: false,
        message: "This quiz is no longer active"
      });
    }

    // Verify student is enrolled
    const isEnrolled = await BatchEnrollment.exists({
      batch: quiz.batch,
      student: req.user._id
    });

    if (!isEnrolled) {
      return res.status(403).json({
        success: false,
        message: "You must be enrolled in this batch to take the quiz"
      });
    }

    // Evaluate the quiz
    const { score, totalQuestions, percentage, passed, evaluatedAnswers, unansweredCount } = evaluateQuiz(quiz, answers);

    // Create attempt record
    const attempt = await QuizAttempt.create({
      quiz: quizId,
      student: req.user._id,
      batch: quiz.batch,
      answers: evaluatedAnswers,
      score,
      totalQuestions,
      percentage,
      passed,
      timeTaken: timeTaken || null,
      unansweredCount: unansweredCount || 0
    });

    // Generate appropriate message based on result and unanswered questions
    let message;
    if (passed) {
      message = "Congratulations! You passed the quiz!";
    } else if (unansweredCount > 0) {
      message = `Quiz completed. ${unansweredCount} question(s) were not answered and counted as incorrect.`;
    } else {
      message = "Quiz completed. Keep studying and try again!";
    }

    res.json({
      success: true,
      message,
      result: {
        score,
        total: totalQuestions,
        percentage,
        passed,
        passingScore: quiz.passingScore,
        attemptId: attempt._id,
        unansweredCount
      }
    });
  } catch (error) {
    console.error("Submit quiz error:", error);
    res.status(500).json({
      success: false,
      message: "Server error submitting quiz",
      error: error.message
    });
  }
};

// Get student's quiz attempts
export const getMyAttempts = async (req, res) => {
  try {
    const { quizId } = req.params;

    const attempts = await QuizAttempt.find({
      quiz: quizId,
      student: req.user._id
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      attempts
    });
  } catch (error) {
    console.error("Get attempts error:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching attempts",
      error: error.message
    });
  }
};

// Get quiz statistics for teacher
export const getQuizStats = async (req, res) => {
  try {
    const { quizId } = req.params;

    const quiz = await Quiz.findById(quizId).lean();
    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found"
      });
    }

    const batch = await Batch.findById(quiz.batch);
    if (batch.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    const attempts = await QuizAttempt.find({ quiz: quizId })
      .populate("student", "name email phone")
      .sort({ createdAt: -1 })
      .lean();

    const uniqueStudents = [...new Set(attempts.map(a => a.student._id.toString()))];
    const totalAttempts = attempts.length;
    const passedAttempts = attempts.filter(a => a.passed).length;
    const avgScore = totalAttempts > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / totalAttempts * 100) / 100
      : 0;

    // Best attempt per student
    const studentBestAttempts = uniqueStudents.map(studentId => {
      const studentAttempts = attempts.filter(a => a.student._id.toString() === studentId);
      const best = studentAttempts.reduce((max, a) => a.percentage > max.percentage ? a : max, studentAttempts[0]);
      return best;
    });

    // Question-wise statistics
    const questionStats = quiz.questions.map((question, index) => {
      const correctCount = attempts.reduce((count, attempt) => {
        const answer = attempt.answers.find(a => 
          a.questionId.toString() === question._id.toString()
        );
        return count + (answer && answer.isCorrect ? 1 : 0);
      }, 0);

      const optionStats = question.options.map((option, optIndex) => {
        const selectedCount = attempts.reduce((count, attempt) => {
          const answer = attempt.answers.find(a => 
            a.questionId.toString() === question._id.toString()
          );
          return count + (answer && answer.selectedOption === optIndex ? 1 : 0);
        }, 0);
        return {
          option,
          selectedCount,
          percentage: totalAttempts > 0 ? Math.round((selectedCount / totalAttempts) * 100) : 0
        };
      });

      return {
        questionNumber: index + 1,
        question: question.question,
        correctAnswer: question.options[question.correctAnswer],
        correctCount,
        correctPercentage: totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0,
        optionStats
      };
    });

    // Score distribution
    const scoreRanges = [
      { range: "0-20", min: 0, max: 20, count: 0 },
      { range: "21-40", min: 21, max: 40, count: 0 },
      { range: "41-60", min: 41, max: 60, count: 0 },
      { range: "61-80", min: 61, max: 80, count: 0 },
      { range: "81-100", min: 81, max: 100, count: 0 }
    ];

    attempts.forEach(attempt => {
      const range = scoreRanges.find(r => attempt.percentage >= r.min && attempt.percentage <= r.max);
      if (range) range.count++;
    });

    // Average time taken
    const attemptsWithTime = attempts.filter(a => a.timeTaken);
    const avgTimeTaken = attemptsWithTime.length > 0
      ? Math.round(attemptsWithTime.reduce((sum, a) => sum + a.timeTaken, 0) / attemptsWithTime.length)
      : null;

    res.json({
      success: true,
      stats: {
        quizInfo: {
          title: quiz.title,
          totalQuestions: quiz.questions.length,
          passingScore: quiz.passingScore,
          timeLimit: quiz.timeLimit
        },
        overview: {
          totalAttempts,
          uniqueStudents: uniqueStudents.length,
          passedAttempts,
          failedAttempts: totalAttempts - passedAttempts,
          passRate: totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0,
          avgScore,
          avgTimeTaken
        },
        scoreDistribution: scoreRanges,
        questionStats,
        studentBestAttempts: studentBestAttempts.sort((a, b) => b.percentage - a.percentage),
        allAttempts: attempts
      }
    });
  } catch (error) {
    console.error("Get quiz stats error:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching quiz stats",
      error: error.message
    });
  }
};

// Get quiz result with detailed answers (Student view)
export const getQuizResult = async (req, res) => {
  try {
    const { quizId, attemptId } = req.params;

    const quiz = await Quiz.findById(quizId).lean();
    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found"
      });
    }

    const attempt = await QuizAttempt.findById(attemptId)
      .populate("student", "name email")
      .lean();

    if (!attempt) {
      return res.status(404).json({
        success: false,
        message: "Attempt not found"
      });
    }

    // Verify it's the student's attempt
    if (attempt.student._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    // Map answers with question details
    const detailedAnswers = quiz.questions.map((question, index) => {
      const answer = attempt.answers.find(a => 
        a.questionId.toString() === question._id.toString()
      );

      return {
        questionNumber: index + 1,
        question: question.question,
        options: question.options,
        correctAnswer: question.correctAnswer,
        correctOption: question.options[question.correctAnswer],
        selectedOption: answer ? answer.selectedOption : null,
        selectedOptionText: answer && answer.selectedOption !== null 
          ? question.options[answer.selectedOption] 
          : null,
        isCorrect: answer ? answer.isCorrect : false,
        isUnanswered: answer ? answer.isUnanswered : true
      };
    });

    res.json({
      success: true,
      attempt: {
        _id: attempt._id,
        score: attempt.score,
        totalQuestions: attempt.totalQuestions,
        percentage: attempt.percentage,
        passed: attempt.passed,
        unansweredCount: attempt.unansweredCount,
        timeTaken: attempt.timeTaken,
        completedAt: attempt.completedAt,
        createdAt: attempt.createdAt
      },
      quiz: {
        title: quiz.title,
        passingScore: quiz.passingScore
      },
      detailedAnswers
    });
  } catch (error) {
    console.error("Get quiz result error:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching quiz result",
      error: error.message
    });
  }
};

