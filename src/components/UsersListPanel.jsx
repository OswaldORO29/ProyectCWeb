import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "https://proyecto-idgs9-v1.onrender.com";

const API_TOKEN =
  import.meta.env.VITE_API_TOKEN ||
  "utr-idgs9-equipo-c2-3730ddaef71af73dc54ff8d9";

function extractUsers(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.users)) return data.users;
  if (Array.isArray(data.usuarios)) return data.usuarios;
  return [];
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

export default function UsersListPanel() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const token =
        localStorage.getItem("utr_token") || localStorage.getItem("token") || "";

      const headers = {
        "Content-Type": "application/json",
        "x-api-token": API_TOKEN,
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const candidatePaths = ["/api/users", "/api/auth/users"];
      let loaded = false;

      for (const path of candidatePaths) {
        try {
          const { data } = await axios.get(`${BASE_URL}${path}`, { headers });
          setUsers(extractUsers(data).map(normalizeUser));
          loaded = true;
          break;
        } catch (err) {
          if (err?.response?.status !== 404) {
            throw err;
          }
        }
      }

      if (!loaded) {
        setUsers([]);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo obtener la lista de usuarios."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.nombre.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.matricula.toLowerCase().includes(q) ||
      u.rol.toLowerCase().includes(q)
    );
  });

  return (
    <section style={{ padding: "20px", maxWidth: "960px", margin: "0 auto" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          marginBottom: "16px",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "20px", color: "#0f172a" }}>
            Usuarios Registrados ({filteredUsers.length})
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
            Consulta de cuentas registradas en el sistema.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchUsers}
          disabled={loading}
          style={{
            backgroundColor: "#2563eb",
            color: "#ffffff",
            border: "none",
            borderRadius: "8px",
            padding: "9px 14px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {loading ? "Cargando..." : "Actualizar lista"}
        </button>
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar por nombre, correo, matrícula o rol..."
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "10px 14px",
          borderRadius: "10px",
          border: "1px solid #cbd5e1",
          fontSize: "14px",
          marginBottom: "16px",
        }}
      />

      {error ? (
        <div
          style={{
            backgroundColor: "#fee2e2",
            color: "#b91c1c",
            border: "1px solid #fca5a5",
            borderRadius: "10px",
            padding: "12px 14px",
            marginBottom: "16px",
            fontSize: "14px",
          }}
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <p style={{ color: "#64748b", fontSize: "14px" }}>
          Cargando usuarios...
        </p>
      ) : filteredUsers.length === 0 ? (
        <div
          style={{
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            padding: "18px",
            color: "#64748b",
            fontSize: "14px",
          }}
        >
          No hay usuarios para mostrar.
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              backgroundColor: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              overflow: "hidden",
            }}
          >
            <thead>
              <tr style={{ backgroundColor: "#f1f5f9", textAlign: "left" }}>
                <th style={{ padding: "12px", fontSize: "13px" }}>Nombre</th>
                <th style={{ padding: "12px", fontSize: "13px" }}>Matrícula</th>
                <th style={{ padding: "12px", fontSize: "13px" }}>Correo</th>
                <th style={{ padding: "12px", fontSize: "13px" }}>Rol</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => (
                <tr key={u.id} style={{ borderTop: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "12px", fontSize: "14px", fontWeight: 600 }}>
                    {u.nombre}
                  </td>
                  <td style={{ padding: "12px", fontSize: "14px", color: "#475569" }}>
                    {u.matricula || "—"}
                  </td>
                  <td style={{ padding: "12px", fontSize: "14px", color: "#475569" }}>
                    {u.email}
                  </td>
                  <td style={{ padding: "12px", fontSize: "12px", fontWeight: 700 }}>
                    <span
                      style={{
                        backgroundColor: u.rol === "ADMIN" ? "#dbeafe" : "#f1f5f9",
                        color: u.rol === "ADMIN" ? "#1d4ed8" : "#334155",
                        padding: "4px 8px",
                        borderRadius: "6px",
                      }}
                    >
                      {u.rol}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}