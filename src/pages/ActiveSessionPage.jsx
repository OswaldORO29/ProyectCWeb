import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "../services/apiClient";
import "../css/ActiveSessionPage.css";

function extractAssignments(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (data.assignment) return [data.assignment];
  if (data.activeAssignment) return [data.activeAssignment];
  if (data.data?.assignment) return [data.data.assignment];
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.assignments)) return data.assignments;
  if (Array.isArray(data.items)) return data.items;
  if (data.assignmentId || data.id || data._id || data.computerId) {
    return [data];
  }
  return [];
}

function normalizeAssignment(item) {
  if (!item) return null;

  const assignmentId = item.assignmentId ?? item.id ?? item._id;
  const estatusRaw = String(
    item.estatus || item.estado || item.status || "ASIGNADA"
  ).toUpperCase();

  const horas = Number(
    item.horasUso ?? item.horas_uso ?? item.hours ?? item.duracionHoras ?? 2
  );

  const rawInicio =
    item.inicio || item.fechaInicio || item.createdAt || item.startTime;
  const inicioMs = rawInicio ? new Date(rawInicio).getTime() : Date.now();
  const validInicio = Number.isFinite(inicioMs) ? inicioMs : Date.now();

  const rawFin = item.finEstimado || item.fin || item.fechaFin || item.endTime;
  const finMs = rawFin
    ? new Date(rawFin).getTime()
    : validInicio + Math.max(horas, 0.5) * 3600 * 1000;

  return {
    id: assignmentId,
    assignmentId,
    computerId: item.computerId,
    pc:
      item.pc ||
      item.numeroInventario ||
      item.numero_inventario ||
      item.computer?.numeroInventario ||
      `Equipo #${item.computerId ?? assignmentId ?? ""}`,
    laboratorio:
      item.laboratorio ||
      item.computer?.laboratorio ||
      item.lab ||
      "Laboratorio",
    pcEstatus: item.pcEstatus || "",
    usuario: item.usuario || item.user?.nombre || "",
    matricula: item.matricula || "",
    materia: item.materia || item.subject || "No especificada",
    horasUso: Number.isFinite(horas) && horas > 0 ? horas : 2,
    inicioMs: validInicio,
    finMs: Number.isFinite(finMs) ? finMs : validInicio + 2 * 3600 * 1000,
    estatus: estatusRaw,
    liberacionForzada: Boolean(item.liberacionForzada),
  };
}

function formatRemaining(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

const ActiveSessionPage = () => {
  const [assignment, setAssignment] = useState(null);
  const [allAssignments, setAllAssignments] = useState([]);
  const [nowMs, setNowMs] = useState(Date.now());
  const [reporteFalla, setReporteFalla] = useState(false);
  const [descripcionFalla, setDescripcionFalla] = useState("");
  const [loading, setLoading] = useState(true);
  const [releasing, setReleasing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const storedUser = JSON.parse(localStorage.getItem("utr_user") || "null");
  const isAdmin = storedUser?.rol === "ADMIN";

  const loadActiveSession = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const { data } = await apiClient.get("/api/labs/assignments", {
        params: { estatus: "ASIGNADA" },
      });

      const list = extractAssignments(data)
        .map(normalizeAssignment)
        .filter(Boolean);

      setAllAssignments(list);

      const propia =
        list.find(
          (item) =>
            item.estatus === "ASIGNADA" &&
            (!storedUser?.id ||
              !item.userId ||
              Number(item.userId) === Number(storedUser.id))
        ) ||
        list.find((item) => item.estatus === "ASIGNADA") ||
        null;

      setAssignment(propia);
      setNowMs(Date.now());
    } catch (err) {
      setAssignment(null);
      setAllAssignments([]);
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo consultar la sesión activa."
      );
    } finally {
      setLoading(false);
    }
  }, [storedUser?.id]);

  useEffect(() => {
    loadActiveSession();
  }, [loadActiveSession]);

  useEffect(() => {
    if (!assignment) return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [assignment]);

  const handleRelease = async (e) => {
    e.preventDefault();
    if (!assignment || releasing) return;

    setError("");
    setMessage("");

    const descLimpia = descripcionFalla.trim();
    if (reporteFalla && descLimpia.length < 5) {
      setError(
        "La descripción de la falla es obligatoria y debe tener al menos 5 caracteres."
      );
      return;
    }

    const targetId = assignment.assignmentId ?? assignment.id;
    if (!targetId) {
      setError("No se encontró el ID de la asignación para liberarla.");
      return;
    }

    try {
      setReleasing(true);
      const { data } = await apiClient.patch(
        `/api/labs/assignments/${targetId}/release`,
        {
          reporteFalla: Boolean(reporteFalla),
          descripcionFalla: reporteFalla ? descLimpia : "",
        }
      );

      const pcEstadoMsg = data?.pcEstatus ? ` (PC: ${data.pcEstatus})` : "";

      setMessage(
        reporteFalla
          ? `Equipo ${assignment.pc} liberado con reporte de falla${pcEstadoMsg}.`
          : `Equipo ${assignment.pc} liberado correctamente${pcEstadoMsg}.`
      );
      setReporteFalla(false);
      setDescripcionFalla("");
      setAssignment(null);
      await loadActiveSession();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo liberar el equipo."
      );
    } finally {
      setReleasing(false);
    }
  };

  return (
    <div className="session-page">
      <header className="session-header">
        <div>
          <span className="session-badge">UTR · PANTALLA C3</span>
          <h1 className="session-title">Mi Sesión Activa</h1>
        </div>
        <div className="labs-nav-actions">
          {isAdmin && (
            <Link to="/admin" className="session-nav-link">
              Panel Admin
            </Link>
          )}
          <Link to="/laboratorios" className="session-nav-link">
            ← Volver a Laboratorios
          </Link>
        </div>
      </header>

      {message && <div className="session-success">{message}</div>}
      {error && <div className="session-error">{error}</div>}

      {loading ? (
        <div className="session-info">Consultando asignación activa...</div>
      ) : !assignment ? (
        <div className="session-empty-card">
          <h2 className="session-empty-title">Sin computadora asignada</h2>
          <p className="session-empty-text">
            No tienes una sesión activa en este momento. Selecciona un equipo
            disponible en el mapa de laboratorios para comenzar.
          </p>
          <Link to="/laboratorios" className="session-primary-btn">
            Ir a Laboratorios
          </Link>
        </div>
      ) : (
        <form onSubmit={handleRelease} className="session-card">
          <div className="session-status-row">
            <h2 className="session-pc-title">Equipo asignado: {assignment.pc}</h2>
            <span className="session-active-pill">{assignment.estatus}</span>
          </div>

          <div className="session-details-grid">
            <div className="session-detail-item">
              <span className="session-detail-label">Laboratorio</span>
              <strong className="session-detail-value">
                {assignment.laboratorio}
              </strong>
            </div>
            <div className="session-detail-item">
              <span className="session-detail-label">Materia</span>
              <strong className="session-detail-value">
                {assignment.materia}
              </strong>
            </div>
            <div className="session-detail-item">
              <span className="session-detail-label">Tiempo asignado</span>
              <strong className="session-detail-value">
                {assignment.horasUso} h
              </strong>
            </div>
            <div className="session-detail-item">
              <span className="session-detail-label">Tiempo restante</span>
              <strong className="session-detail-value">
                {formatRemaining(assignment.finMs - nowMs)}
              </strong>
            </div>
          </div>

          <label className="session-checkbox-row">
            <input
              type="checkbox"
              checked={reporteFalla}
              onChange={(e) => setReporteFalla(e.target.checked)}
              disabled={releasing}
            />
            <span className="session-checkbox-label">
              Reportar falla técnica al liberar (pasa PC a MANTENIMIENTO)
            </span>
          </label>

          {reporteFalla && (
            <div className="session-group">
              <label htmlFor="descripcionFalla" className="session-label">
                Descripción de la falla (mínimo 5 caracteres):
              </label>
              <textarea
                id="descripcionFalla"
                rows={3}
                value={descripcionFalla}
                onChange={(e) => setDescripcionFalla(e.target.value)}
                disabled={releasing}
                className="session-textarea"
                placeholder="Ej. El teclado no escribe o el equipo se reinicia..."
              />
            </div>
          )}

          <button
            type="submit"
            disabled={releasing}
            className="session-release-btn"
          >
            {releasing ? "Liberando equipo..." : "Liberar Equipo"}
          </button>
        </form>
      )}

      {isAdmin && allAssignments.length > 0 && (
        <section className="session-card">
          <h2 className="session-pc-title">
            Monitor de Asignaciones Activas ({allAssignments.length})
          </h2>
          {allAssignments.map((item) => (
            <div key={item.assignmentId} className="session-status-row">
              <span>
                <strong>{item.pc}</strong> ({item.laboratorio}) ·{" "}
                {item.usuario || "Usuario"} · {item.materia}
              </span>
              <span className="session-active-pill">{item.estatus}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
};

export default ActiveSessionPage;