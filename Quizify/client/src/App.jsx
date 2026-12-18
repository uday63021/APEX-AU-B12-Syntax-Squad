import { useAuth } from "./auth-context";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import AdminDashboard from "./components/AdminDashboard";
import AuthForm from "./components/AuthForm";
import BookmarkedQuestions from "./components/BookmarkedQuestions";
import CommunityQuizzes from "./components/CommunityQuizzes";
import CustomQuizBuilder from "./components/CustomQuizBuilder";
import CreatorDashboard from "./components/CreatorDashboard";
import LeaderboardPage from "./components/LeaderboardPage";
import PracticeQuiz from "./components/PracticeQuiz";
import QuizAnalysis from "./components/QuizAnalysis";
import QuizAttempt from "./components/QuizAttempt";
import QuizCatalog from "./components/QuizCatalog";
import SiteFooter from "./components/SiteFooter";
import SiteHeader from "./components/SiteHeader";
import StudentDashboard from "./components/StudentDashboard";
import StudentHistory from "./components/StudentHistory";
import StudentProfile from "./components/StudentProfile";
import LiveHostRoom from "./components/LiveHostRoom";
import StudyModes from "./components/StudyModes";

function AppFrame({ children, mainClass = "platform-shell dashboard-shell" }) {
  return <><SiteHeader /><main className={mainClass}>{children}</main><SiteFooter /></>;
}

function RequireRole({ roles, children }) {
  const location = useLocation();
  const { user, loading } = useAuth();

  if (loading) return <AppFrame><p className="empty-state">Checking your account...</p></AppFrame>;
  if (!user) return <Navigate to="/auth/login" state={{ from: location }} replace />;
  if (!roles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return typeof children === "function" ? children(user) : children;
}

function QuizRoute() {
  const { quizId } = useParams();
  return <AppFrame mainClass="platform-shell quiz-shell"><QuizAttempt quizId={quizId} /></AppFrame>;
}

function StudyRoute() {
  return <AppFrame><StudyModes /></AppFrame>;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<QuizCatalog />} />
      <Route path="/auth/login" element={<AppFrame mainClass="platform-shell auth-shell"><AuthForm mode="login" /></AppFrame>} />
      <Route path="/auth/register" element={<AppFrame mainClass="platform-shell auth-shell"><AuthForm mode="register" /></AppFrame>} />
      <Route path="/student" element={<RequireRole roles={["STUDENT"]}>{(user) => <AppFrame><StudentDashboard user={{ id: user.id, name: user.name }} /></AppFrame>}</RequireRole>} />
      <Route path="/creator" element={<RequireRole roles={["CREATOR", "ADMIN"]}>{(user) => <AppFrame><CreatorDashboard user={{ id: user.id, name: user.name, role: user.role }} /></AppFrame>}</RequireRole>} />
      <Route path="/admin" element={<RequireRole roles={["ADMIN"]}><AppFrame><AdminDashboard /></AppFrame></RequireRole>} />
      <Route path="/profile" element={<RequireRole roles={["STUDENT", "CREATOR", "ADMIN"]}><AppFrame><StudentProfile /></AppFrame></RequireRole>} />
      <Route path="/history" element={<RequireRole roles={["STUDENT"]}><AppFrame><StudentHistory /></AppFrame></RequireRole>} />
      <Route path="/bookmarks" element={<RequireRole roles={["STUDENT"]}><AppFrame><BookmarkedQuestions /></AppFrame></RequireRole>} />
      <Route path="/leaderboards" element={<AppFrame><LeaderboardPage /></AppFrame>} />
      <Route path="/quiz/:quizId" element={<QuizRoute />} />
      <Route path="/study/:quizId/:mode" element={<RequireRole roles={["STUDENT"]}><StudyRoute /></RequireRole>} />
      <Route path="/analysis" element={<RequireRole roles={["STUDENT"]}><AppFrame><QuizAnalysis /></AppFrame></RequireRole>} />
      <Route path="/custom-quiz" element={<RequireRole roles={["STUDENT"]}><AppFrame><CustomQuizBuilder /></AppFrame></RequireRole>} />
      <Route path="/community" element={<AppFrame><CommunityQuizzes /></AppFrame>} />
      <Route path="/live/join" element={<RequireRole roles={["STUDENT", "CREATOR", "ADMIN"]}>{(user) => <AppFrame><StudentDashboard user={{ id: user.id, name: user.name }} /></AppFrame>}</RequireRole>} />
      <Route path="/live/host" element={<RequireRole roles={["STUDENT", "CREATOR", "ADMIN"]}>{(user) => <AppFrame><LiveHostRoom user={{ id: user.id, name: user.name, role: user.role }} /></AppFrame>}</RequireRole>} />
      <Route path="/practice" element={<><PracticeQuiz /><SiteFooter /></>} />
      <Route path="/help" element={<AppFrame><HelpPage /></AppFrame>} />
      <Route path="/unauthorized" element={<AppFrame mainClass="platform-shell auth-shell"><UnauthorizedPage /></AppFrame>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function HelpPage() {
  const rules = [
    ["Standard quizzes", "Choose a quiz from the catalog. Each question has one correct option and a timer. If time runs out, that question is recorded as unanswered."],
    ["Scoring and attempts", "The quiz is evaluated when you submit it. Your score, percentage, and answer review are saved to your history. A creator may set a maximum number of attempts."],
    ["Live rooms", "Sign in as a student, enter the six-digit PIN shared by the host, and answer each question before the server timer expires."],
    ["Bookmarks", "Save questions from the quiz view or answer review and revisit them from Bookmarked Questions."],
  ];
  return <section className="dashboard-content help-content" aria-labelledby="help-title"><p className="eyebrow"><span className="eyebrow-dot" /> A QUICK FIELD GUIDE</p><h1 id="help-title">Quiz rules &amp; help</h1><p className="intro-copy">A few notes for playing, hosting, and keeping your progress tidy.</p><div className="help-grid">{rules.map(([title, body], index) => <article className="help-item" key={title}><span className="help-index">0{index + 1}</span><div><h2>{title}</h2><p>{body}</p></div></article>)}</div></section>;
}

function UnauthorizedPage() {
  return <section className="access-denied" aria-labelledby="access-denied-title"><p className="eyebrow"><span className="eyebrow-dot" /> ACCESS RESTRICTED</p><h1 id="access-denied-title">This desk isn't yours.</h1><p className="intro-copy">Your account doesn't have permission to view this page.</p></section>;
}

export default App;
