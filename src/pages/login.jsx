import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiClient } from "../services/apiClient";
import "../css/Login.css";

const SESSION_KEY = "utr_token";

function parseJwtPayload(token) {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

const Login = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const tokenExistente = localStorage.getItem(SESSION_KEY);
    const rolExistente = localStorage.getItem("utr_role");
    if (tokenExistente) {
      navigate(rolExistente === "ADMIN" ? "/admin" : "/laboratorios", {
        replace: true,
      });
    }
  }, [navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (guardando) return;
    setError("");

    const email = formData.email.trim();
    const password = formData.password;

    if (!email || !password) {
      setError("Por favor complete los campos obligatorios.");
      return;
    }

    setGuardando(true);
    try {
      const { data } = await apiClient.post("/api/auth/login", {
        email,
        password,
      });

      const token =
        data?.token || data?.accessToken || data?.jwt || data?.data?.token;
      if (!token) {
        setError("El servidor no devolvió un token de sesión válido.");
        setGuardando(false);
        return;
      }

      const payload = parseJwtPayload(token) || {};
      const userObj = data?.user || data?.data?.user || {};
      const rol = (
        userObj?.rol ||
        userObj?.role ||
        payload?.rol ||
        payload?.role ||
        "USER"
      ).toUpperCase();

      const userData = {
        id: userObj?.id ?? payload?.id ?? payload?.sub ?? null,
        nombre:
          userObj?.nombre || userObj?.name || payload?.nombre || email.split("@")[0],
        matricula: userObj?.matricula || payload?.matricula || "",
        email: userObj?.email || email,
        rol,
      };

      localStorage.setItem(SESSION_KEY, token);
      localStorage.setItem("utr_user", JSON.stringify(userData));
      localStorage.setItem("utr_role", rol);

      navigate(rol === "ADMIN" ? "/admin" : "/laboratorios", {
        replace: true,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo iniciar sesión."
      );
      setGuardando(false);
    }
  };

  return (
    <div className="login-container">
      <form onSubmit={handleSubmit} className="login-card">
        <span className="login-badge">UTR · CONTROL DE LABORATORIOS</span>
        <h2 className="login-title">Acceso a Laboratorios UTR</h2>

        {error && <div className="login-error">{error}</div>}

        <div className="login-group">
          <label htmlFor="email" className="login-label">
            Correo Institucional:
          </label>
          <input
            id="email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            disabled={guardando}
            className="login-input"
            placeholder="Ej. alumno@equipo-c2.utr"
          />
        </div>

        <div className="login-group">
          <label htmlFor="password" className="login-label">
            Contraseña:
          </label>
          <input
            id="password"
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            disabled={guardando}
            className="login-input"
            placeholder="••••••••"
          />
        </div>

        <div className="login-group">
          <label htmlFor="carrera" className="login-label">
            Programa Académico:
          </label>
          <input
            id="carrera"
            type="text"
            name="carrera"
            value="Ingeniería en Desarrollo y Gestión de Software"
            disabled
            className="login-input-disabled"
          />
        </div>

        <button type="submit" disabled={guardando} className="login-button">
          {guardando ? "Iniciando sesión..." : "Iniciar Sesión"}
        </button>

        <p className="login-footer">
          ¿No tienes cuenta?{" "}
          <Link to="/registro" className="login-link">
            Crear cuenta
          </Link>
        </p>
      </form>
    </div>
  );
};

export default Login;