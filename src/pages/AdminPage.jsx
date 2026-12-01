import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import "../css/AdminPage.css";

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "https://proyecto-idgs9-v1.onrender.com";

const API_TOKEN =
  import.meta.env.VITE_API_TOKEN ||
  "utr-idgs9-equipo-c2-3730ddaef71af73dc54ff8d9";

const ESTATUS_PC = ["DISPONIBLE", "OCUPADA", "MANTENIMIENTO"];
const ESTATUS_EQ = ["DISPONIBLE", "EN_USO", "MANTENIMIENTO", "BAJA"];
const TIPOS_EQUIPO = ["Proyector", "Cable HDMI", "Switch"];

function extractList(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.computers)) return data.computers;
  if (Array.isArray(data.equipment)) return data.equipment;
  if (Array.isArray(data.users)) return data.users;
  if (Array.isArray(data.usuarios)) return data.usuarios;
  return [];
}

function normalizeComputer(item, index) {
  return {
    id: item?.id ?? item?._id ?? item?.computerId ?? index + 1,
    numeroInventario: item?.numeroInventario || item?.pc || `PC-${index + 1}`,
    laboratorio: item?.laboratorio || "Lab-A",
    especificaciones: item?.especificaciones || "Equipo de cómputo UTR",
    perifericosIncluidos: Array.isArray(item?.perifericosIncluidos)
      ? item.perifericosIncluidos
      : [],
    ultimoReporteFalla: item?.ultimoReporteFalla || "",
    estatus: (item?.estatus || "DISPONIBLE").toUpperCase(),
  };
}

function normalizeEquipment(item, index) {
  return {
    id: item?.id ?? item?._id ?? index + 1,
    tipo: item?.tipo || "Proyector",
    numeroSerie: item?.numeroSerie || `SER-${index + 1}`,
    laboratorio: item?.laboratorio || "Lab-A",
    descripcion: item?.descripcion || "",
    estatus: (item?.estatus || "DISPONIBLE").toUpperCase(),
  };
}

function normalizeUser(item, index) {
  return {
    id: item?.id ?? item?._id ?? item?.userId ?? index + 1,
    nombre: item?.nombre || item?.name || "Sin nombre",
    matricula: item?.matricula || "",
    email: item?.email || "",
    rol: String(item?.rol || item?.role || "USER").toUpperCase(),
  };
}

function getStatusPillClass(estatus) {
  const clean = String(estatus || "").toLowerCase();
  if (clean === "disponible") {
    return "admin-status-pill admin-status-pill--disponible";
  }
  if (clean === "ocupada" || clean === "en_uso" || clean === "baja") {
    return "admin-status-pill admin-status-pill--ocupada";
  }
  return "admin-status-pill admin-status-pill--mantenimiento";
}

export default function AdminPage({ user, onNavigate, onLogout }) {
  const [activeTab, setActiveTab] = useState("computadoras");
  const [labOptions, setLabOptions] = useState([]);
  const [computers, setComputers] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [users, setUsers] = useState([]);

  const [pcFilterStatus, setPcFilterStatus] = useState("TODOS");
  const [eqFilterStatus, setEqFilterStatus] = useState("TODOS");
  const [searchUser, setSearchUser] = useState("");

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

  const clearFeedback = () => {
    setMessage("");
    setError("");
  };

  const handleLogoutClick = () => {
    localStorage.removeItem("utr_token");
    localStorage.removeItem("token");
    localStorage.removeItem("accessToken");
    localStorage.removeItem("user");
    localStorage.removeItem("utr_user");

    if (typeof onLogout === "function") {
      onLogout();
      return;
    }
    if (typeof onNavigate === "function") {
      onNavigate("login");
      return;
    }
    window.location.href = "/login";
  };

  const getHeaders = () => {
    const token =
      localStorage.getItem("utr_token") ||
      localStorage.getItem("token") ||
      localStorage.getItem("accessToken") ||
      "";
    const headers = {
      "Content-Type": "application/json",
      "x-api-token": API_TOKEN,
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const fetchUsers = useCallback(async () => {
    const candidatePaths = ["/api/users", "/api/auth/users"];
    for (const path of candidatePaths) {
      try {
        const { data } = await axios.get(`${BASE_URL}${path}`, {
          headers: getHeaders(),
        });
        setUsers(extractList(data).map(normalizeUser));
        return;
      } catch (err) {
        if (err?.response?.status !== 404) {
          throw err;
        }
      }
    }
    setUsers([]);
  }, []);

  const loadAllFromApi = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const headers = getHeaders();
      const [labsRes, compRes, eqRes, usersRes] = await Promise.allSettled([
        axios.get(`${BASE_URL}/api/labs/computers/labs`, { headers }),
        axios.get(`${BASE_URL}/api/labs/computers`, { headers }),
        axios.get(`${BASE_URL}/api/labs/equipment`, { headers }),
        fetchUsers(),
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
            compRes.reason?.message ||
            "No se pudieron cargar las computadoras."
        );
      }

      if (eqRes.status === "fulfilled") {
        setEquipment(extractList(eqRes.value.data).map(normalizeEquipment));
      } else {
        setEquipment([]);
      }

      if (usersRes.status === "rejected" && activeTab === "usuarios") {
        setError(
          usersRes.reason?.response?.data?.message ||
            usersRes.reason?.message ||
            "No se pudo cargar la lista de usuarios."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [fetchUsers, activeTab]);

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
      .map((i) => i.trim())
      .filter(Boolean);

    if (!numeroInventario || !especificaciones) {
      setError("Completa el número de inventario y las especificaciones.");
      return;
    }

    try {
      setSaving(true);
      await axios.post(
        `${BASE_URL}/api/labs/computers`,
        {
          numeroInventario,
          laboratorio: newPc.laboratorio,
          especificaciones,
          perifericosIncluidos,
        },
        { headers: getHeaders() }
      );

      setNewPc({ ...newPc, numeroInventario: "", especificaciones: "" });
      setMessage(`Computadora ${numeroInventario} registrada.`);
      await loadAllFromApi();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo registrar la computadora."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleComputerStatus = async (pc, nuevoEstatus) => {
    clearFeedback();
    try {
      setSaving(true);
      const { data } = await axios.patch(
        `${BASE_URL}/api/labs/computers/${pc.id}`,
        {
          laboratorio: pc.laboratorio,
          especificaciones: pc.especificaciones,
          perifericosIncluidos: pc.perifericosIncluidos || [],
          estatus: nuevoEstatus,
        },
        { headers: getHeaders() }
      );

      const actualizada = data?.computer || data;
      setComputers((prev) =>
        prev.map((item) =>
          item.id === pc.id
            ? {
                ...item,
                estatus: (actualizada?.estatus || nuevoEstatus).toUpperCase(),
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
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo actualizar el estatus."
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
      setError("Completa tipo, número de serie y laboratorio.");
      return;
    }

    try {
      setSaving(true);
      const { data } = await axios.post(
        `${BASE_URL}/api/labs/equipment`,
        {
          tipo: newEquipment.tipo,
          numeroSerie,
          laboratorio,
          descripcion,
        },
        { headers: getHeaders() }
      );

      setNewEquipment({
        tipo: newEquipment.tipo,
        numeroSerie: "",
        laboratorio,
        descripcion: "",
      });
      setMessage(
        `Periférico ${data?.tipo || newEquipment.tipo} (${numeroSerie}) registrado.`
      );
      await loadAllFromApi();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo guardar el periférico."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEquipmentStatus = async (eq, nuevoEstatus) => {
    clearFeedback();
    try {
      setSaving(true);
      const { data } = await axios.patch(
        `${BASE_URL}/api/labs/equipment/${eq.id}`,
        {
          tipo: eq.tipo,
          numeroSerie: eq.numeroSerie,
          laboratorio: eq.laboratorio,
          descripcion: eq.descripcion || "",
          estatus: nuevoEstatus,
        },
        { headers: getHeaders() }
      );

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
          `Estatus de ${eq.numeroSerie} actualizado a ${nuevoEstatus}.`
      );
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo actualizar el periférico."
      );
    } finally {
      setSaving(false);
    }
  };

  const dynamicLabs = Array.from(
    new Set(
      [
        ...labOptions,
        ...computers.map((c) => c.laboratorio),
        ...equipment.map((e) => e.laboratorio),
        "Lab-A",
        "Lab-B",
        "Redes",
      ].filter(Boolean)
    )
  );

  const filteredComputers =
    pcFilterStatus === "TODOS"
      ? computers
      : computers.filter((c) => c.estatus === pcFilterStatus);

  const filteredEquipment =
    eqFilterStatus === "TODOS"
      ? equipment
      : equipment.filter((e) => e.estatus === eqFilterStatus);

  const filteredUsers = users.filter((u) => {
    const q = searchUser.trim().toLowerCase();
    if (!q) return true;
    return (
      u.nombre.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.matricula.toLowerCase().includes(q) ||
      u.rol.toLowerCase().includes(q)
    );
  });

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <span className="admin-badge">UTR · ADMIN</span>
          <h1 className="admin-title">Panel de Control</h1>
          <p className="admin-subtitle">
            {user?.nombre || "Administrador"}
            {user?.email ? ` · ${user.email}` : ""}
          </p>
        </div>

        <div className="admin-nav-actions">
          {onNavigate ? (
            <>
              <button
                type="button"
                className="admin-nav-link"
                onClick={() => onNavigate("labs")}
              >
                C1
              </button>
              <button
                type="button"
                className="admin-nav-link"
                onClick={() => onNavigate("session")}
              >
                C3
              </button>
            </>
          ) : null}

          <button
            type="button"
            className="admin-logout-btn"
            onClick={handleLogoutClick}
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <section className="admin-summary-grid">
        <div className="admin-stat-card">
          <span className="admin-stat-label">Computadoras</span>
          <span className="admin-stat-value">{computers.length}</span>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-label">Periféricos</span>
          <span className="admin-stat-value">{equipment.length}</span>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-label">Usuarios registrados</span>
          <span className="admin-stat-value">{users.length}</span>
        </div>
      </section>

      <div className="admin-tabs">
        <button
          type="button"
          className={`admin-tab ${
            activeTab === "computadoras" ? "admin-tab--active" : ""
          }`}
          onClick={() => {
            clearFeedback();
            setActiveTab("computadoras");
          }}
        >
          PCs ({computers.length})
        </button>

        <button
          type="button"
          className={`admin-tab ${
            activeTab === "equipos" ? "admin-tab--active" : ""
          }`}
          onClick={() => {
            clearFeedback();
            setActiveTab("equipos");
          }}
        >
          Equipos ({equipment.length})
        </button>

        <button
          type="button"
          className={`admin-tab ${
            activeTab === "usuarios" ? "admin-tab--active" : ""
          }`}
          onClick={() => {
            clearFeedback();
            setActiveTab("usuarios");
          }}
        >
          Usuarios ({users.length})
        </button>
      </div>

      {message ? <div className="admin-success">{message}</div> : null}
      {error ? <div className="admin-error">{error}</div> : null}

      {activeTab === "computadoras" && (
        <div>
          <form className="admin-form-card" onSubmit={handleAddComputer}>
            <h2 className="admin-form-title">+ Registrar Computadora</h2>

            <div className="admin-form-grid">
              <div className="admin-field">
                <label className="admin-label">No. Inventario</label>
                <input
                  type="text"
                  className="admin-input"
                  value={newPc.numeroInventario}
                  onChange={(e) =>
                    setNewPc({ ...newPc, numeroInventario: e.target.value })
                  }
                  placeholder="Ej. UTR-PC-01"
                />
              </div>

              <div className="admin-field">
                <label className="admin-label">Laboratorio</label>
                <select
                  className="admin-select"
                  value={newPc.laboratorio}
                  onChange={(e) =>
                    setNewPc({ ...newPc, laboratorio: e.target.value })
                  }
                >
                  {dynamicLabs.map((lab) => (
                    <option key={lab} value={lab}>
                      {lab}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label className="admin-label">Especificaciones</label>
                <input
                  type="text"
                  className="admin-input"
                  value={newPc.especificaciones}
                  onChange={(e) =>
                    setNewPc({ ...newPc, especificaciones: e.target.value })
                  }
                  placeholder="Ej. Core i7, 16GB RAM"
                />
              </div>

              <div className="admin-field">
                <label className="admin-label">Periféricos</label>
                <input
                  type="text"
                  className="admin-input"
                  value={newPc.perifericosTexto}
                  onChange={(e) =>
                    setNewPc({ ...newPc, perifericosTexto: e.target.value })
                  }
                  placeholder="Monitor, Teclado, Mouse"
                />
              </div>

              <div className="admin-field">
                <button
                  type="submit"
                  className="admin-primary-btn"
                  disabled={saving}
                >
                  {saving ? "Guardando..." : "Registrar PC"}
                </button>
              </div>
            </div>
          </form>

          <div className="admin-toolbar">
            <div className="admin-filter-group">
              <span className="admin-filter-label">Estatus:</span>
              {["TODOS", ...ESTATUS_PC].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`admin-filter-btn ${
                    pcFilterStatus === st ? "admin-filter-btn--active" : ""
                  }`}
                  onClick={() => setPcFilterStatus(st)}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="admin-secondary-btn"
              onClick={loadAllFromApi}
              disabled={loading}
            >
              {loading ? "Actualizando..." : "Actualizar"}
            </button>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Inventario</th>
                  <th>Laboratorio</th>
                  <th>Especificaciones</th>
                  <th>Estatus</th>
                  <th>Cambiar estatus</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5}>Cargando computadoras...</td>
                  </tr>
                ) : filteredComputers.length === 0 ? (
                  <tr>
                    <td colSpan={5}>No hay computadoras registradas.</td>
                  </tr>
                ) : (
                  filteredComputers.map((pc) => (
                    <tr key={pc.id}>
                      <td>
                        <strong>{pc.numeroInventario}</strong>
                        {pc.ultimoReporteFalla ? (
                          <div className="admin-subtitle">
                            Reporte: {pc.ultimoReporteFalla}
                          </div>
                        ) : null}
                      </td>
                      <td>{pc.laboratorio}</td>
                      <td>{pc.especificaciones}</td>
                      <td>
                        <span className={getStatusPillClass(pc.estatus)}>
                          {pc.estatus}
                        </span>
                      </td>
                      <td>
                        <select
                          className="admin-status-select"
                          value={pc.estatus}
                          disabled={saving}
                          onChange={(e) =>
                            handleComputerStatus(pc, e.target.value)
                          }
                        >
                          {ESTATUS_PC.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "equipos" && (
        <div>
          <form className="admin-form-card" onSubmit={handleAddEquipment}>
            <h2 className="admin-form-title">+ Registrar Periférico</h2>

            <div className="admin-form-grid">
              <div className="admin-field">
                <label className="admin-label">Tipo</label>
                <select
                  className="admin-select"
                  value={newEquipment.tipo}
                  onChange={(e) =>
                    setNewEquipment({ ...newEquipment, tipo: e.target.value })
                  }
                >
                  {TIPOS_EQUIPO.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label className="admin-label">Número de Serie</label>
                <input
                  type="text"
                  className="admin-input"
                  value={newEquipment.numeroSerie}
                  onChange={(e) =>
                    setNewEquipment({
                      ...newEquipment,
                      numeroSerie: e.target.value,
                    })
                  }
                  placeholder="Ej. EPS-12345"
                />
              </div>

              <div className="admin-field">
                <label className="admin-label">Laboratorio</label>
                <select
                  className="admin-select"
                  value={newEquipment.laboratorio}
                  onChange={(e) =>
                    setNewEquipment({
                      ...newEquipment,
                      laboratorio: e.target.value,
                    })
                  }
                >
                  {dynamicLabs.map((lab) => (
                    <option key={lab} value={lab}>
                      {lab}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label className="admin-label">Descripción</label>
                <input
                  type="text"
                  className="admin-input"
                  value={newEquipment.descripcion}
                  onChange={(e) =>
                    setNewEquipment({
                      ...newEquipment,
                      descripcion: e.target.value,
                    })
                  }
                  placeholder="Descripción"
                />
              </div>

              <div className="admin-field">
                <button
                  type="submit"
                  className="admin-primary-btn"
                  disabled={saving}
                >
                  {saving ? "Guardando..." : "Registrar Periférico"}
                </button>
              </div>
            </div>
          </form>

          <div className="admin-toolbar">
            <div className="admin-filter-group">
              <span className="admin-filter-label">Estatus:</span>
              {["TODOS", ...ESTATUS_EQ].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`admin-filter-btn ${
                    eqFilterStatus === st ? "admin-filter-btn--active" : ""
                  }`}
                  onClick={() => setEqFilterStatus(st)}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="admin-secondary-btn"
              onClick={loadAllFromApi}
              disabled={loading}
            >
              {loading ? "Actualizando..." : "Actualizar"}
            </button>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>No. Serie</th>
                  <th>Laboratorio</th>
                  <th>Descripción</th>
                  <th>Estatus</th>
                  <th>Cambiar estatus</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6}>Cargando periféricos...</td>
                  </tr>
                ) : filteredEquipment.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No hay periféricos registrados.</td>
                  </tr>
                ) : (
                  filteredEquipment.map((eq) => (
                    <tr key={eq.id}>
                      <td>
                        <strong>{eq.tipo}</strong>
                      </td>
                      <td>{eq.numeroSerie}</td>
                      <td>{eq.laboratorio}</td>
                      <td>{eq.descripcion || "—"}</td>
                      <td>
                        <span className={getStatusPillClass(eq.estatus)}>
                          {eq.estatus}
                        </span>
                      </td>
                      <td>
                        <select
                          className="admin-status-select"
                          value={eq.estatus}
                          disabled={saving}
                          onChange={(e) =>
                            handleEquipmentStatus(eq, e.target.value)
                          }
                        >
                          {ESTATUS_EQ.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "usuarios" && (
        <div>
          <div className="admin-toolbar">
            <input
              type="text"
              className="admin-input"
              value={searchUser}
              onChange={(e) => setSearchUser(e.target.value)}
              placeholder="Buscar usuario por nombre, matrícula, correo o rol..."
              style={{ minWidth: "260px", flex: 1 }}
            />

            <button
              type="button"
              className="admin-secondary-btn"
              onClick={loadAllFromApi}
              disabled={loading}
            >
              {loading ? "Actualizando..." : "Actualizar Lista"}
            </button>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Matrícula</th>
                  <th>Correo</th>
                  <th>Rol</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={4}>Cargando usuarios...</td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4}>No se encontraron usuarios registrados.</td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.nombre}</strong>
                      </td>
                      <td>{u.matricula || "—"}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className={getStatusPillClass(u.rol)}>
                          {u.rol}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}