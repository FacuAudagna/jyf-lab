import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import VerifyEmail from './pages/VerifyEmail';
import ResetPassword from './pages/ResetPassword';
import InDevelopment from './pages/InDevelopment';
import Insumos from './pages/Insumos';
import Pedidos from './pages/Pedidos';
import Productos from './pages/Productos';
import Clientes from './pages/Clientes';
import Users from './pages/Users';
import Profile from './pages/Profile';
import Informes from './pages/Informes';
import ProtectedRoute from './components/ProtectedRoute';
import './index.css';

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          {/* Rutas públicas */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Rutas protegidas */}
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/perfil" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/usuarios" element={<ProtectedRoute allowedRoles={['admin']}><Users /></ProtectedRoute>} />

          {/* Módulos de Operación y Catálogo */}
          <Route path="/clientes" element={<ProtectedRoute><Clientes /></ProtectedRoute>} />
          <Route path="/pedidos" element={<ProtectedRoute><Pedidos /></ProtectedRoute>} />
          <Route path="/productos" element={<ProtectedRoute><Productos /></ProtectedRoute>} />
          <Route path="/insumos" element={<ProtectedRoute><Insumos /></ProtectedRoute>} />
          <Route path="/informes" element={<ProtectedRoute allowedRoles={['admin', 'operador']}><Informes /></ProtectedRoute>} />

          {/* Módulos en desarrollo */}
          <Route path="/disenos" element={<ProtectedRoute><InDevelopment title="Diseños" /></ProtectedRoute>} />

          {/* Redirigir cualquier otra ruta */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
