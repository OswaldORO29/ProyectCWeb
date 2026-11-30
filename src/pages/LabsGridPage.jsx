ompleto: LabsGridPage.jsx

import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiClient } from "../services/apiClient";
import AssignModal from "../components/AssignModal";
import "../css/labsGrdPage.css";

// Filtros de estatus
const ESTATUS_PC = [
  "TODOS",
  "DISPONIBLE",
  "OCUPADA",
  "MANTENIMIENTO",
];

const ESTATUS_EQ = [
  "TODOS",
  "DISPONIBLE",
  "EN_USO",
  "MANTENIMIENTO",
  "BAJA",
];

// Extraer listas de la respuesta de la API
function extractList(data) {
  if (!data) return [];

  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.computers)) return data.computers;
  if (Array.isArray(data.equipment)) return data.equipment;
  if (Array.isArray(data.items)) return data.items;

  return [];
}

// Normalizar computadoras
function normalizeComputer(item, index) {
  return {
    id: item?.id ?? item?._id ?? item?.computerId ?? index + 1,

    numeroInventario:
      item?.numeroInventario ||
      item?.numero_inventario ||
      item?.pc ||
      item?.codigo ||
      `PC-${index + 1}`,

    laboratorio:
      item?.laboratorio ||
      item?.lab ||
      "Sin laboratorio",

    especificaciones:
      item?.especificaciones ||
      item?.specs ||
      "Sin especificaciones",

    perifericosIncluidos: Array.isArray(item?.perifericosIncluidos)
      ? item.perifericosIncluidos
      : [],

    ultimoReporteFalla:
      item?.ultimoReporteFalla || "",

    estatus: (
      item?.estatus ||
      item?.estado ||
      item?.status ||
      "DISPONIBLE"
    ).toUpperCase(),
  };
}

// Normalizar periféricos
function normalizeEquipment(item, index) {
  return {
    id: item?.id ?? item?._id ?? index + 1,

    tipo:
      item?.tipo ||
      item?.type ||
      "Proyector",

    numeroSerie:
      item?.numeroSerie ||
      item?.numero_serie ||
      item?.codigo ||
      `SER-${index + 1}`,

    laboratorio:
      item?.laboratorio ||
      item?.lab ||
      "Sin laboratorio",

    descripcion:
      item?.descripcion || "",

    estatus: (
      item?.estatus ||
      item?.estado ||
      item?.status ||
      "DISPONIBLE"
    ).toUpperCase(),
  };
}

const LabsGridPage = () => {
  const navigate = useNavigate();

  // Estados
  const [vista, setVista] = useState("computadoras");

  const [labOptions, setLabOptions] = useState([]);
  const [laboratorio, setLaboratorio] = useState("Todos");

  const [estatusFilter, setEstatusFilter] = useState("TODOS");
  const [search, setSearch] = useState("");

  const [computers, setComputers] = useState([]);
  const [equipment, setEquipment] = useState([]);

  const [selectedPc, setSelectedPc] = useState(null);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Usuario almacenado
  const storedUser = JSON.parse(
    localStorage.getItem("utr_user") || "null"
  );

  // Obtener catálogo de laboratorios
  const fetchLabsCatalog = useCallback(async () => {
    try {
      const { data } = await apiClient.get(
        "/api/labs/computers/labs"
      );

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
          ? data.data
          : [];

      setLabOptions(list.filter(Boolean));

    } catch (err) {
      console.error(
        "Error al cargar laboratorios:",
        err
      );
    }
  }, []);

  // Obtener computadoras y periféricos
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const pcParams = {};

      if (laboratorio !== "Todos") {
        pcParams.laboratorio = laboratorio;
      }

      if (
        estatusFilter !== "TODOS" &&
        vista === "computadoras"
      ) {
        pcParams.estatus = estatusFilter;
      }

      if (search.trim()) {
        pcParams.search = search.trim();
      }

      const eqParams = {};

      if (laboratorio !== "Todos") {
        eqParams.laboratorio = laboratorio;
      }

      if (
        estatusFilter !== "TODOS" &&
        vista === "equipos"
      ) {
        eqParams.estatus = estatusFilter;
      }

      const [compRes, eqRes] = await Promise.allSettled([
        apiClient.get("/api/labs/computers", {
          params: pcParams,
        }),

        apiClient.get("/api/labs/equipment", {
          params: eqParams,
        }),
      ]);

      // Computadoras
      if (compRes.status === "fulfilled") {
        setComputers(
          extractList(compRes.value.data).map(
            normalizeComputer
          )
        );
      } else {
        setComputers([]);

        setError(
          compRes.reason?.response?.data?.message ||
          compRes.reason?.userMessage ||
          "No se pudieron cargar las computadoras desde la API."
        );
      }

      // Periféricos
      if (eqRes.status === "fulfilled") {
        setEquipment(
          extractList(eqRes.value.data).map(
            normalizeEquipment
          )
        );
      } else {
        setEquipment([]);
      }

    } catch (err) {
      console.error("Error al cargar información:", err);
      setError("Ocurrió un error al cargar la información.");
    } finally {
      setLoading(false);
    }
  }, [laboratorio, estatusFilter, search, vista]);

  // Cargar catálogo al iniciar
  useEffect(() => {
    fetchLabsCatalog();
  }, [fetchLabsCatalog]);

  // Actualizar datos cuando cambien los filtros
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Seleccionar computadora
  const handleSelect = (pc) => {
    if (pc.estatus === "DISPONIBLE") {
      setSelectedPc(pc);
    }
  };

  // Confirmar asignación
  const handleConfirmAssign = async ({
    computerId,
    materia,
    horasUso,
  }) => {
    try {
      setSubmitting(true);

      const payload = {
        computerId: Number(computerId),
        materia,
        horasUso: Number(horasUso),
      };

      if (
        storedUser?.id !== undefined &&
        storedUser?.id !== null
      ) {
        const parsedId = Number(storedUser.id);

        payload.userId = Number.isNaN(parsedId)
          ? storedUser.id
          : parsedId;
      }

      await apiClient.post(
        "/api/labs/assignments",
        payload
      );

      setSelectedPc(null);

      await fetchData();

      navigate("/sesion-activa");

    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.userMessage ||
        "No se pudo completar la asignación.";

      if (
        err.response?.status === 400 ||
        err.response?.status === 409 ||
        /asignad|activa|pendiente/i.test(msg)
      ) {
        setSelectedPc(null);
        navigate("/sesion-activa");
        return;
      }

      throw err;

    } finally {
      setSubmitting(false);
    }
  };

  // Cerrar sesión
  const handleLogout = () => {
    localStorage.removeItem("utr_token");
    localStorage.removeItem("utr_user");
    localStorage.removeItem("utr_role");

    navigate("/login", { replace: true });
  };

  // Laboratorios disponibles
  const laboratoriosDisponibles = [
    "Todos",
    ...Array.from(
      new Set(
        [
          ...labOptions,
          ...computers.map((c) => c.laboratorio),
          ...equipment.map((e) => e.laboratorio),
        ].filter(Boolean)
      )
    ),
  ];

  // Opciones de estatus según la vista
  const estatusOptions =
    vista === "computadoras"
      ? ESTATUS_PC
      : ESTATUS_EQ;

  return (
    <div className="labs-page">

      {/* ENCABEZADO */}
      <header className="labs-header">

        <div>
          <span className="labs-badge">
            UTR · PANTALLA C1
          </span>

          <h1 className="labs-title">
            Mapa y Cuadrícula de Laboratorios
          </h1>

          {storedUser && (
            <p className="labs-subtitle">
              {storedUser.nombre} · Rol: {storedUser.rol}
            </p>
          )}
        </div>

        <div className="labs-nav-actions">

          <Link
            to="/sesion-activa"
            className="labs-nav-link"
          >
            Mi Sesión Activa
          </Link>

          {storedUser?.rol === "ADMIN" && (
            <Link
              to="/admin"
              className="labs-nav-link"
            >
              Panel Admin
            </Link>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="labs-logout-btn"
          >
            Cerrar Sesión
          </button>

        </div>
      </header>

      {/* FILTROS */}
      <section className="labs-filter-bar">

        <div className="labs-tab-group">

          <button
            type="button"
            onClick={() => {
              setVista("computadoras");
              setEstatusFilter("TODOS");
            }}
            className={`labs-tab-btn ${
              vista === "computadoras"
                ? "labs-tab-btn--active"
                : ""
            }`}
          >
            Computadoras ({computers.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setVista("equipos");
              setEstatusFilter("TODOS");
            }}
            className={`labs-tab-btn ${
              vista === "equipos"
                ? "labs-tab-btn--active"
                : ""
            }`}
          >
            Periféricos ({equipment.length})
          </button>

        </div>

        {/* FILTRO LABORATORIO */}
        <label
          htmlFor="labSelect"
          className="labs-filter-label"
        >
          Laboratorio:
        </label>

        <select
          id="labSelect"
          value={laboratorio}
          onChange={(e) => setLaboratorio(e.target.value)}
          className="labs-select"
        >
          {laboratoriosDisponibles.map((lab) => (
            <option key={lab} value={lab}>
              {lab}
            </option>
          ))}
        </select>

        {/* FILTRO ESTATUS */}
        <label
          htmlFor="statusSelect"
          className="labs-filter-label"
        >
          Estatus:
        </label>

        <select
          id="statusSelect"
          value={estatusFilter}
          onChange={(e) => setEstatusFilter(e.target.value)}
          className="labs-select"
        >
          {estatusOptions.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        {/* BUSCADOR */}
        {vista === "computadoras" && (
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar inventario o specs..."
            className="labs-select"
          />
        )}

        {/* ACTUALIZAR */}
        <button
          type="button"
          onClick={fetchData}
          className="labs-reset-btn"
        >
          Actualizar
        </button>

      </section>

      {/* MENSAJE DE ERROR */}
      {error && (
        <div className="labs-error">
          {error}
        </div>
      )}

      {/* CONTENIDO */}
      {loading ? (

        <div className="labs-info">
          Cargando información desde la API...
        </div>

      ) : vista === "computadoras" ? (

        // VISTA DE COMPUTADORAS
        computers.length === 0 ? (

          <div className="labs-info">
            No hay computadoras que coincidan con el filtro.
          </div>

        ) : (

          <div className="labs-grid">

            {computers.map((pc) => {

              const statusKey = (pc.estatus || "MANTENIMIENTO")
                .toLowerCase()
                .replaceAll("_", "-");

              const available =
                pc.estatus === "DISPONIBLE";

              return (
                <div
                  key={pc.id}
                  onClick={() => handleSelect(pc)}
                  className={`pc-card pc-card--${statusKey}`}
                >

                  <div className="pc-card-top">

                    <span className="pc-inv">
                      {pc.numeroInventario}
                    </span>

                    <span
                      className={`pc-status pc-status--${statusKey}`}
                    >
                      {pc.estatus}
                    </span>

                  </div>

                  <p className="pc-specs">
                    {pc.especificaciones}
                  </p>

                  {pc.perifericosIncluidos.length > 0 && (
                    <small className="pc-meta">
                      Periféricos:{" "}
                      {pc.perifericosIncluidos.join(", ")}
                    </small>
                  )}

                  <small className="pc-meta">
                    {pc.laboratorio}
                    {available ? " · Clic para asignar" : ""}
                  </small>

                </div>
              );
            })}

          </div>
        )

      ) : (

        // VISTA DE PERIFÉRICOS
        equipment.length === 0 ? (

          <div className="labs-info">
            No hay periféricos que coincidan con el filtro.
          </div>

        ) : (

          <div className="labs-grid">

            {equipment.map((eq) => {

              const statusKey = (eq.estatus || "DISPONIBLE")
                .toLowerCase()
                .replaceAll("_", "-");

              return (
                <div
                  key={eq.id}
                  className={`pc-card pc-card--${statusKey}`}
                >

                  <div className="pc-card-top">

                    <span className="pc-inv">
                      {eq.tipo}
                    </span>

                    <span
                      className={`pc-status pc-status--${statusKey}`}
                    >
                      {eq.estatus}
                    </span>

                  </div>

                  <p className="pc-specs">
                    Serie: {eq.numeroSerie}
                  </p>

                  {eq.descripcion && (
                    <small className="pc-meta">
                      {eq.descripcion}
                    </small>
                  )}

                  <small className="pc-meta">
                    {eq.laboratorio}
                  </small>

                </div>
              );
            })}

          </div>
        )

      )}

      {/* MODAL DE ASIGNACIÓN */}
      <AssignModal
        computer={selectedPc}
        onClose={() => setSelectedPc(null)}
        onConfirm={handleConfirmAssign}
        loading={submitting}
      />

    </div>
  );
};

export default LabsGridPage;