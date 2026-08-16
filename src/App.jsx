import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import AdminPortal from './pages/AdminPortal'
import ChangeTemporaryPassword from './pages/ChangeTemporaryPassword'
import Community from './pages/Community'
import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import Login from './pages/Login'
import ParentPortal from './pages/ParentPortal'
import Profile from './pages/Profile'
import Register from './pages/Register'
import StudentPortal from './pages/StudentPortal'
import TeacherPortal from './pages/TeacherPortal'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/app" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="admin" element={<ProtectedRoute roles={['admin']}><AdminPortal /></ProtectedRoute>} />
        <Route path="teacher" element={<ProtectedRoute roles={['teacher', 'admin']}><TeacherPortal /></ProtectedRoute>} />
        <Route path="parent" element={<ProtectedRoute roles={['parent', 'member', 'admin']}><ParentPortal /></ProtectedRoute>} />
        <Route path="student" element={<ProtectedRoute roles={['student', 'admin']}><StudentPortal /></ProtectedRoute>} />
        <Route path="change-temporary-password" element={<ChangeTemporaryPassword />} />
        <Route path="community" element={<Community />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<Landing />} />
    </Routes>
  )
}
