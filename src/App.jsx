import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { useAuth } from './lib/auth.jsx'
import { HOME } from './lib/menus.js'
import { fetchAll } from './lib/server.js'
import Login from './pages/Login.jsx'

const Setup = lazy(() => import('./pages/Setup.jsx'))

const messages = () => import('./pages/shared/Messages.jsx')
const announcements = () => import('./pages/shared/Announcements.jsx')
const feedback = () => import('./pages/shared/Feedback.jsx')
const profile = () => import('./pages/shared/Profile.jsx')
const courseForm = () => import('./pages/hod/CourseForm.jsx')
const sessionForm = () => import('./pages/hod/SessionForm.jsx')
const subjectForm = () => import('./pages/hod/SubjectForm.jsx')
const teacherForm = () => import('./pages/hod/TeacherForm.jsx')
const studentForm = () => import('./pages/hod/StudentForm.jsx')
const feeForm = () => import('./pages/hod/FeeForm.jsx')

const LOAD = {
  hod: {
    '': () => import('./pages/hod/Home.jsx'),
    teachers: () => import('./pages/hod/Teachers.jsx'), 'teachers/add': teacherForm, 'teachers/:id': teacherForm,
    students: () => import('./pages/hod/Students.jsx'), 'students/add': studentForm, 'students/:id': studentForm,
    promote: () => import('./pages/hod/Promote.jsx'),
    courses: () => import('./pages/hod/Courses.jsx'), 'courses/add': courseForm, 'courses/:id': courseForm,
    subjects: () => import('./pages/hod/Subjects.jsx'), 'subjects/add': subjectForm, 'subjects/:id': subjectForm,
    sessions: () => import('./pages/hod/Sessions.jsx'), 'sessions/add': sessionForm, 'sessions/:id': sessionForm,
    attendance: () => import('./pages/hod/Attendance.jsx'),
    results: () => import('./pages/hod/Results.jsx'),
    'fees/many': () => import('./pages/hod/FeeMany.jsx'),
    fees: () => import('./pages/hod/Fees.jsx'), 'fees/add/:studentId': feeForm, 'fees/:id': feeForm,
    'fees/history/:studentId': () => import('./pages/hod/FeeHistory.jsx'),
    leave: () => import('./pages/hod/Leaves.jsx'),
    'student-feedback': () => import('./pages/hod/StudentFeedback.jsx'),
    'teacher-feedback': () => import('./pages/hod/TeacherFeedback.jsx'),
    announcements: () => import('./pages/hod/Announcements.jsx'),
    profile: () => import('./pages/hod/Profile.jsx'),
    messages, 'messages/:id': messages,
  },
  teacher: {
    '': () => import('./pages/teacher/Home.jsx'),
    'take-attendance': () => import('./pages/teacher/TakeAttendance.jsx'),
    attendance: () => import('./pages/teacher/Attendance.jsx'),
    results: () => import('./pages/teacher/Results.jsx'),
    feedback, messages, 'messages/:id': messages, announcements, profile,
  },
  student: {
    '': () => import('./pages/student/Home.jsx'),
    attendance: () => import('./pages/student/Attendance.jsx'),
    results: () => import('./pages/student/Results.jsx'),
    fees: () => import('./pages/student/Fees.jsx'),
    leave: () => import('./pages/student/Leave.jsx'),
    feedback, messages, 'messages/:id': messages, announcements, profile,
  },
}

const made = new Map()
const page = (load) => {
  if (!made.has(load)) made.set(load, lazy(load))
  const Page = made.get(load)
  return <Page />
}
const ROUTES = Object.entries(LOAD).map(([role, pages]) => [role, Object.entries(pages).map(([path, load]) => ({ path: path ? `/${role}/${path}` : `/${role}`, element: page(load) }))])

// Each role can open only its own pages. Anything else goes back to its own home.
function RoleArea({ role }) {
  const { user } = useAuth()
  const allowed = user?.role === role
  // After the first page is shown, the other pages of this role are fetched quietly,
  // so they open at once when they are clicked
  useEffect(() => {
    if (!allowed) return
    const timer = setTimeout(() => {
      for (const load of new Set(Object.values(LOAD[role]))) load().catch(() => {})
      fetchAll(role).catch(() => {})
    }, 800)
    return () => clearTimeout(timer)
  }, [allowed, role])
  if (!user) return <Navigate to={`/login/${role}`} replace />
  if (!allowed) return <Navigate to={HOME[user.role]} replace />
  return <Layout />
}

function Start() {
  const { user } = useAuth()
  return <Navigate to={user ? HOME[user.role] : '/login'} replace />
}

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/login/:role?" element={<Login />} />
        <Route path="/setup" element={<Setup />} />
        {ROUTES.map(([role, pages]) => (
          <Route key={role} element={<RoleArea role={role} />}>
            {pages.map((r) => <Route key={r.path} path={r.path} element={r.element} />)}
          </Route>
        ))}
        <Route path="*" element={<Start />} />
      </Routes>
    </Suspense>
  )
}
