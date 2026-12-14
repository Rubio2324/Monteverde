import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Acudientes from './pages/Acudientes'
import Beneficiarios from './pages/Beneficiarios'
import BeneficiarioFicha from './pages/BeneficiarioFicha'
import BeneficiarioNuevo from './pages/BeneficiarioNuevo'
import BeneficiarioEditar from './pages/BeneficiarioEditar'
import Colegios from './pages/Colegios'
import Profesores from './pages/Profesores'
import ProfesorDetalle from './pages/ProfesorDetalle'
import ColegioDetalle from './pages/ColegioDetalle'
import Cursos from './pages/Cursos'
import CursoDetalle from './pages/CursoDetalle'
import CursoEditor from './pages/CursoEditor'
import Inscripciones from './pages/Inscripciones'
import InscripcionDetalle from './pages/InscripcionDetalle'
import Preferencias from './pages/Preferencias'
import Guia from './pages/Guia'
import Auditoria from './pages/Auditoria'
import { ResumenProvider } from './resumen'

function Protegida({ children }) {
  const { user, cargando } = useAuth()
  if (cargando) return null
  if (!user) return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <Protegida>
            <ResumenProvider>
              <Layout />
            </ResumenProvider>
          </Protegida>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="beneficiarios" element={<Beneficiarios />} />
        <Route path="beneficiarios/nuevo" element={<BeneficiarioNuevo />} />
        <Route path="beneficiarios/:documento" element={<BeneficiarioFicha />} />
        <Route path="beneficiarios/:documento/editar" element={<BeneficiarioEditar />} />
        <Route path="acudientes" element={<Acudientes />} />
        <Route path="profesores" element={<Profesores />} />
        <Route path="profesores/:documento" element={<ProfesorDetalle />} />
        <Route path="colegios" element={<Colegios />} />
        <Route path="colegios/:id" element={<ColegioDetalle />} />
        <Route path="cursos" element={<Cursos />} />
        <Route path="cursos/nuevo" element={<CursoEditor />} />
        <Route path="cursos/:id" element={<CursoDetalle />} />
        <Route path="cursos/:id/editar" element={<CursoEditor />} />
        <Route path="inscripciones" element={<Inscripciones />} />
        <Route path="inscripciones/:id" element={<InscripcionDetalle />} />
        <Route path="auditoria" element={<Auditoria />} />
        <Route path="preferencias" element={<Preferencias />} />
        <Route path="guia" element={<Guia />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}