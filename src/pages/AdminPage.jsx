import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiClient } from "../services/apiClient";
import "../css/AdminPage.css";

const ESTATUS_PC = ["DISPONIBLE", "OCUPADA", "MANTENIMIENTO"];
const ESTATUS_EQ = ["DISPONIBLE", "EN_USO", "MANTENIMIENTO", "BAJA"];
const TIPOS_EQUIPO = ["Proyector", "Cable HDMI", "Switch"];

function extractList(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.computers)) return data.computers;
  if (Array.isArray(data.equipment)) return data.equipment;
  if (Array.isArray(data.items)) return data.items;
  return [];
}

function normalizeComputer(item, index) {
  return {
    id: item?.id ?? item?._id ?? item?.computerId ?? index + 1,
    numeroInventario:
      item?.numeroInventario ||
      item?.numero_inventario ||
      item?.pc ||
      `PC-${index + 1}`,
    laboratorio: item?.laboratorio || item?.lab || "Lab-A",
    especificaciones:
      item?.especificaciones || item?.specs || "Equipo de cómputo UTR",
    perifericosIncluidos: Array.isArray(item?.perifericosIncluidos)
      ? item.perifericosIncluidos
      : [],
    ultimoReporteFalla: item?.ultimoReporteFalla || "",
    estatus: (
      item?.estatus ||
      item?.estado ||
      item?.status ||
      "DISPONIBLE"
    ).toUpperCase(),
  };
}

function normalizeEquipment(item, index) {
  return {
    id: item?.id ?? item?._id ?? index + 1,
    tipo: item?.tipo || item?.type || "Proyector",
    numeroSerie:
      item?.numeroSerie || item?.numero_serie || `SER-${index + 1}`,
    laboratorio: item?.laboratorio || item?.lab || "Lab-A",
    descripcion: item?.descripcion || "",
    estatus: (
      item?.estatus ||
      item?.estado ||
      item?.status ||
      "DISPONIBLE"
    ).toUpperCase(),
  };
}

const AdminPage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("computadoras");
  const [filtroLab, setFiltroLab] = useState("Todos");
  const [filtroEstatusPc, setFiltroEstatusPc] = useState("TODOS");
  const [searchPc, setSearchPc] = useState("");

  const [labOptions, setLabOptions] = useState([]);
  const [computers, setComputers] = useState([]);
  const [equipment, setEquipment] = useState([]);

  const [newPc, setNewPc] = useState({
    numeroInventario: "",
    laboratorio: "Lab-A",
    especificaciones: "",
    perifericosTexto: "Monitor, Teclado, Mouse",
  });

  const [newEquipment, setNewEquipment] = useState({
    tipo: "Proyector",
    numeroSerie: "",
    laboratorio: "Lab-A",
    descripcion: "",
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const storedUser = JSON.parse(localStorage.getItem("utr_user") || "null");

  const clearFeedback = () => {
    setMessage("");
    setError("");
  };

  const loadAllFromApi = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const pcParams = {};
      if (filtroLab !== "Todos") pcParams.laboratorio = filtroLab;
      if (filtroEstatusPc !== "TODOS") pcParams.estatus = filtroEstatusPc;
      if (searchPc.trim()) pcParams.search = searchPc.trim();

      const [labsRes, compRes, eqRes] = await Promise.allSettled([
        apiClient.get("/api/labs/computers/labs"),
        apiClient.get("/api/labs/computers", { params: pcParams }),
        apiClient.get("/api/labs/equipment"),
      ]);

      if (labsRes.status === "fulfilled") {
        const list = Array.isArray(labsRes.value.data)
          ? labsRes.value.data
          : Array.isArray(labsRes.value.data?.data)
          ? labsRes.value.data.data
          : [];
        setLabOptions(list.filter(Boolean));
      }

      if (compRes.status === "fulfilled") {
        setComputers(extractList(compRes.value.data).map(normalizeComputer));
      } else {
        setComputers([]);
        setError(
          compRes.reason?.response?.data?.message ||
            compRes.reason?.userMessage ||
            "No se pudieron cargar las computadoras desde la API."
        );
      }

      if (eqRes.status === "fulfilled") {
        setEquipment(extractList(eqRes.value.data).map(normalizeEquipment));
      } else {
        setEquipment([]);
      }
    } finally {
      setLoading(false);
    }
  }, [filtroLab, filtroEstatusPc, searchPc]);

  useEffect(() => {
    loadAllFromApi();
  }, [loadAllFromApi]);

  const handleAddComputer = async (e) => {
    e.preventDefault();
    clearFeedback();

    const numeroInventario = newPc.numeroInventario.trim();
    const especificaciones = newPc.especificaciones.trim();
    const perifericosIncluidos = newPc.perifericosTexto
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (!numeroInventario || !especificaciones) {
      setError("Completa el número de inventario y las especificaciones.");
      return;
    }

    try {
      setSaving(true);
      await apiClient.post("/api/labs/computers", {
        numeroInventario,
        laboratorio: newPc.laboratorio,
        especificaciones,
        perifericosIncluidos,
      });

      setNewPc({
        ...newPc,
        numeroInventario: "",
        especificaciones: "",
      });
      setMessage(`Computadora ${numeroInventario} registrada en la API.`);
      await loadAllFromApi();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo guardar la computadora en la API."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleComputerStatus = async (pc, nuevoEstatus) => {
    clearFeedback();
    const pcId = pc?.id;
    if (!pcId) {
      setError("No se encontró el ID de la computadora.");
      return;
    }

    const payload = {
      laboratorio: pc.laboratorio || "",
      especificaciones: pc.especificaciones || "",
      perifericosIncluidos: Array.isArray(pc.perifericosIncluidos)
        ? pc.perifericosIncluidos
        : [],
      estatus: nuevoEstatus,
    };

    try {
      setSaving(true);
      const { data } = await apiClient.patch(
        `/api/labs/computers/${pcId}`,
        payload
      );

      const actualizada = data?.computer || data;
      setComputers((prev) =>
        prev.map((item) =>
          item.id === pcId
            ? {
                ...item,
                estatus: (actualizada?.estatus || nuevoEstatus).toUpperCase(),
                laboratorio: actualizada?.laboratorio || item.laboratorio,
                especificaciones:
                  actualizada?.especificaciones || item.especificaciones,
                perifericosIncluidos: Array.isArray(
                  actualizada?.perifericosIncluidos
                )
                  ? actualizada.perifericosIncluidos
                  : item.perifericosIncluidos,
                ultimoReporteFalla:
                  actualizada?.ultimoReporteFalla ?? item.ultimoReporteFalla,
              }
            : item
        )
      );

      setMessage(
        data?.message ||
          `Estatus de ${pc.numeroInventario} actualizado a ${nuevoEstatus}.`
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo actualizar el estatus en la API."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddEquipment = async (e) => {
    e.preventDefault();
    clearFeedback();

    const numeroSerie = newEquipment.numeroSerie.trim();
    const laboratorio = newEquipment.laboratorio.trim();
    const descripcion = newEquipment.descripcion.trim();

    if (!newEquipment.tipo || !numeroSerie || !laboratorio) {
      setError("Completa el tipo, número de serie y laboratorio.");
      return;
    }

    try {
      setSaving(true);
      const { data } = await apiClient.post("/api/labs/equipment", {
        tipo: newEquipment.tipo,
        numeroSerie,
        laboratorio,
        descripcion,
      });

      setNewEquipment({
        tipo: newEquipment.tipo,
        numeroSerie: "",
        laboratorio,
        descripcion: "",
      });
      setMessage(
        `Periférico ${data?.tipo || newEquipment.tipo} (${numeroSerie}) registrado con estatus ${
          data?.estatus || "DISPONIBLE"
        }.`
      );
      await loadAllFromApi();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo guardar el periférico en la API."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEquipmentStatus = async (eq, nuevoEstatus) => {
    clearFeedback();
    if (!eq?.id) return;

    try {
      setSaving(true);
      const { data } = await apiClient.patch(`/api/labs/equipment/${eq.id}`, {
        tipo: eq.tipo,
        numeroSerie: eq.numeroSerie,
        laboratorio: eq.laboratorio,
        descripcion: eq.descripcion || "",
        estatus: nuevoEstatus,
      });

      const actualizado = data?.equipment || data;
      setEquipment((prev) =>
        prev.map((item) =>
          item.id === eq.id
            ? {
                ...item,
                estatus: (actualizado?.estatus || nuevoEstatus).toUpperCase(),
              }
            : item
        )
      );

      setMessage(
        data?.message ||
          `Estatus del periférico ${eq.numeroSerie} actualizado a ${nuevoEstatus}.`
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo actualizar el estatus del periférico."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("utr_token");
    localStorage.removeItem("utr_user");
    localStorage.removeItem("utr_role");
    navigate("/login", { replace: true });
  };

  const dynamicLabNames = Array.from(
    new Set(
      [
        ...labOptions,
        ...computers.map((c) => c.laboratorio),
        ...equipment.map((eq) => eq.laboratorio),
        "Lab-A",
        "Lab-B",
        "Redes",
      ].filter(Boolean)
    )
  );

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <span className="admin-badge">UTR · PANEL DE ADMINISTRADOR</span>
          <h1 className="admin-title">
            Gestión de Computadoras y Periféricos
          </h1>
          <p className="admin-subtitle">
            {storedUser?.nombre || "Administrador TI"} · Contrato Proyecto C
          </p>
        </div>

        <div className="admin-nav-actions">
          <Link to="/laboratorios" className="admin-nav-link">
            Cuadrícula (C1)
          </Link>
          <Link to="/sesion-activa" className="admin-nav-link">
            Sesión Activa / Monitor (C3)
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="admin-logout-btn"
          >
            Cerrar Sesión
          </button>
        </div>
      </header>

      {message && <div className="admin-success">{message}</div>}
      {error && <div className="admin-error">{error}</div>}

      <section className="admin-summary-grid">
        <div className="admin-stat-card">
          <span className="admin-stat-label">Laboratorios</span>
          <strong className="admin-stat-value">{dynamicLabNames.length}</strong>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-label">Computadoras</span>
          <strong className="admin-stat-value">{computers.length}</strong>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-label">Periféricos</span>
          <strong className="admin-stat-value">{equipment.length}</strong>
        </div>
      </section>

      <nav className="admin-tabs">
        <button
          type="button"
          onClick={() => {
            clearFeedback();
            setActiveTab("computadoras");
          }}
          className={`admin-tab ${
            activeTab === "computadoras" ? "admin-tab--active" : ""
          }`}
        >
          Computadoras ({computers.length})
        </button>
        <button
          type="button"
          onClick={() => {
            clearFeedback();
            setActiveTab("equipos");
          }}
          className={`admin-tab ${
            activeTab === "equipos" ? "admin-tab--active" : ""
          }`}
        >
          Periféricos ({equipment.length})
        </button>
      </nav>

      {activeTab === "computadoras" && (
        <>
          <form onSubmit={handleAddComputer} className="admin-form-card">
            <h2 className="admin-form-title">+ Registrar Computadora</h2>
            <div className="admin-form-grid">
              <div className="admin-field">
                <label className="admin-label">No. Inventario *</label>
                <input
                  type="text"
                  value={newPc.numeroInventario}
                  onChange={(e) =>
                    setNewPc({ ...newPc, numeroInventario: e.target.value })
                  }
                  className="admin-input"
                  placeholder="Ej. UTR-PC-01"
                />
              </div>

              <div className="admin-field">
                <label className="admin-label">Laboratorio *</label>
                <select
                  value={newPc.laboratorio}
                  onChange={(e) =>
                    setNewPc({ ...newPc, laboratorio: e.target.value })
                  }
                  className="admin-select"
                >
                  {dynamicLabNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label className="admin-label">Especificaciones *</label>
                <input
                  type="text"
                  value={newPc.especificaciones}
                  onChange={(e) =>
                    setNewPc({ ...newPc, especificaciones: e.target.value })
                  }
                  className="admin-input"
                  placeholder="Ej. Core i7, 16GB RAM"
                />
              </div>

              <div className="admin-field">
                <label className="admin-label">
                  Periféricos incluidos (coma)
                </label>
                <input
                  type="text"
                  value={newPc.perifericosTexto}
                  onChange={(e) =>
                    setNewPc({ ...newPc, perifericosTexto: e.target.value })
                  }
                  className="admin-input"
                  placeholder="Monitor, Teclado, Mouse"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="admin-primary-btn"
              >
                {saving ? "Guardando..." : "Registrar PC"}
              </button>
            </div>
          </form>

          <div className="admin-toolbar">
            <div className="admin-filter-group">
              <span className="admin-filter-label">Laboratorio:</span>
              {["Todos", ...dynamicLabNames].map((lab) => (
                <button
                  key={lab}
                  type="button"
                  onClick={() => setFiltroLab(lab)}
                  className={`admin-filter-btn ${
                    filtroLab === lab ? "admin-filter-btn--active" : ""
                  }`}
                >
                  {lab}
                </button>
              ))}
            </div>

            <div className="admin-filter-group">
              <select
                value={filtroEstatusPc}
                onChange={(e) => setFiltroEstatusPc(e.target.value)}
                className="admin-select"
              >
                <option value="TODOS">Todos los estatus</option>
                {ESTATUS_PC.map((op) => (
                  <option key={op} value={op}>
                    {op}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={searchPc}
                onChange={(e) => setSearchPc(e.target.value)}
                placeholder="Buscar..."
                className="admin-input"
              />

              <button
                type="button"
                onClick={loadAllFromApi}
                className="admin-secondary-btn"
              >
                Actualizar
              </button>
            </div>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Inventario</th>
                  <th>Laboratorio</th>
                  <th>Especificaciones</th>
                  <th>Último Reporte</th>
                  <th>Estatus</th>
                  <th>Cambiar Estatus</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6}>Cargando computadoras...</td>
                  </tr>
                ) : computers.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No hay computadoras para mostrar.</td>
                  </tr>
                ) : (
                  computers.map((pc) => {
                    const statusKey = (
                      pc.estatus || "MANTENIMIENTO"
                    ).toLowerCase();
                    return (
                      <tr key={pc.id}>
                        <td>
                          <strong>{pc.numeroInventario}</strong>
                        </td>
                        <td>{pc.laboratorio}</td>
                        <td>{pc.especificaciones}</td>
                        <td>{pc.ultimoReporteFalla || "—"}</td>
                        <td>
                          <span
                            className={`admin-status-pill admin-status-pill--${statusKey}`}
                          >
                            {pc.estatus}
                          </span>
                        </td>
                        <td>
                          <select
                            disabled={saving}
                            value={pc.estatus}
                            onChange={(e) =>
                              handleComputerStatus(pc, e.target.value)
                            }
                            className="admin-status-select"
                          >
                            {ESTATUS_PC.map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTab === "equipos" && (
        <>
          <form onSubmit={handleAddEquipment} className="admin-form-card">
            <h2 className="admin-form-title">+ Registrar Periférico</h2>
            <div className="admin-form-grid">
              <div className="admin-field">
                <label className="admin-label">Tipo *</label>
                <select
                  value={newEquipment.tipo}
                  onChange={(e) =>
                    setNewEquipment({ ...newEquipment, tipo: e.target.value })
                  }
                  className="admin-select"
                >
                  {TIPOS_EQUIPO.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label className="admin-label">Número de Serie *</label>
                <input
                  type="text"
                  value={newEquipment.numeroSerie}
                  onChange={(e) =>
                    setNewEquipment({
                      ...newEquipment,
                      numeroSerie: e.target.value,
                    })
                  }
                  className="admin-input"
                  placeholder="Ej. EPS-12345"
                />
              </div>

              <div className="admin-field">
                <label className="admin-label">Laboratorio *</label>
                <select
                  value={newEquipment.laboratorio}
                  onChange={(e) =>
                    setNewEquipment({
                      ...newEquipment,
                      laboratorio: e.target.value,
                    })
                  }
                  className="admin-select"
                >
                  {dynamicLabNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label className="admin-label">Descripción</label>
                <input
                  type="text"
                  value={newEquipment.descripcion}
                  onChange={(e) =>
                    setNewEquipment({
                      ...newEquipment,
                      descripcion: e.target.value,
                    })
                  }
                  className="admin-input"
                  placeholder="Ej. Proyector HDMI principal"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="admin-primary-btn"
              >
                {saving ? "Guardando..." : "Registrar Periférico"}
              </button>
            </div>
          </form>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Número de Serie</th>
                  <th>Laboratorio</th>
                  <th>Descripción</th>
                  <th>Estatus</th>
                  <th>Cambiar Estatus</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6}>Cargando periféricos...</td>
                  </tr>
                ) : equipment.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No hay periféricos registrados en la API.</td>
                  </tr>
                ) : (
                  equipment.map((eq) => {
                    const statusKey = (eq.estatus || "DISPONIBLE")
                      .toLowerCase()
                      .replaceAll("_", "-");
                    return (
                      <tr key={eq.id}>
                        <td>
                          <strong>{eq.tipo}</strong>
                        </td>
                        <td>{eq.numeroSerie}</td>
                        <td>{eq.laboratorio}</td>
                        <td>{eq.descripcion || "—"}</td>
                        <td>
                          <span
                            className={`admin-status-pill admin-status-pill--${statusKey}`}
                          >
                            {eq.estatus}
                          </span>
                        </td>
                        <td>
                          <select
                            disabled={saving}
                            value={eq.estatus}
                            onChange={(e) =>
                              handleEquipmentStatus(eq, e.target.value)
                            }
                            className="admin-status-select"
                          >
                            {ESTATUS_EQ.map((op) => (
                              <option key={op} value={op}>
                                {op}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminPage;