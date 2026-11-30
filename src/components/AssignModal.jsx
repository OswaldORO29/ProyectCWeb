import { useState, useEffect } from "react";
import "../css/AssignMOdal.css";

const AssignModal = ({ computer, onClose, onConfirm, loading }) => {
  const [materia, setMateria] = useState("");
  const [horasUso, setHorasUso] = useState(2);
  const [error, setError] = useState("");

  useEffect(() => {
    if (computer) {
      setMateria("");
      setHorasUso(2);
      setError("");
    }
  }, [computer]);

  if (!computer) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const materiaLimpia = materia.trim();
    const horasNum = Number(horasUso);

    if (!materiaLimpia) {
      setError("Por favor ingresa la materia.");
      return;
    }

    if (!horasNum || horasNum < 1 || horasNum > 8) {
      setError("Ingresa un número de horas de uso válido (1 a 8).");
      return;
    }

    try {
      await onConfirm({
        computerId: computer.id,
        materia: materiaLimpia,
        horasUso: horasNum,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo completar la asignación."
      );
    }
  };

  return (
    <div className="modal-backdrop">
    <form onSubmit={handleSubmit} className="modal-card">
      <span className="modal-badge">UTR · ASIGNACIÓN</span>
      <h2 className="modal-title">Asignar {computer.numeroInventario}</h2>
      <p className="modal-meta">
          {computer.laboratorio} · {computer.especificaciones}
        </p>

        {error && <div className="modal-error">{error}</div>}

        <div className="modal-group">
          <label htmlFor="materia" className="modal-label">
            Materia:
          </label>
          <input
            id="materia"
            type="text"
            name="materia"
            value={materia}
            onChange={(e) => setMateria(e.target.value)}
            disabled={loading}
            className="modal-input"
            placeholder="Ej. Desarrollo Web Integral"
          />
        </div>

        <div className="modal-group">
          <label htmlFor="horasUso" className="modal-label">
            Horas de uso (horasUso):
          </label>
          <input
            id="horasUso"
            type="number"
            name="horasUso"
            min="1"
            max="8"
            value={horasUso}
            onChange={(e) => setHorasUso(e.target.value)}
            disabled={loading}
            className="modal-input"
          />
        </div>

        <div className="modal-actions">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="modal-cancel-btn"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading}
            className="modal-confirm-btn"
          >
            {loading ? "Asignando..." : "Confirmar Asignación"}
          </button>
        </div>
      </form>
    </div>
  );
};


export default AssignModal;