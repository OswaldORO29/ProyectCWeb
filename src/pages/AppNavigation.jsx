import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Login from "./login";
import Register from "./register";
import LabsGridPage from "./LabsGridPage";
import ActiveSessionPage from "./ActiveSessionPage";
import AdminPage from "./AdminPage"; 

export default function AppNavigation() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Register />} />
        <Route path="/laboratorios" element={<LabsGridPage />} />
        <Route path="/laboratios" element={<Navigate to="/laboratorios" replace />} />
        <Route path="/sesion-activa" element={<ActiveSessionPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </BrowserRouter>
  );
}