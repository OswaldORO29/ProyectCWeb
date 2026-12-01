import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiClient } from "../services/apiClient";
import "../css/register.css";

const Register = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    nombre: "",
    matricula: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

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

    const nombre = formData.nombre.trim();
    const matricula = formData.matricula.trim();
    const email = formData.email.trim();
    const password = formData.password;
    const confirmPassword = formData.confirmPassword;

    if (!nombre || !matricula || !email || !password || !confirmPassword) {
      setError("Por favor complete los campos obligatorios.");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Ingresa un correo institucional válido.");
      return;
    }

    if (password.length < 8) {
      setError("La contraseña debe tener mínimo 8 caracteres.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setGuardando(true);
    try {
      await apiClient.post("/api/auth/register", {
        nombre,
        matricula,
        email,
        password,
        rol: "USER",
      });

      navigate("/login", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.userMessage ||
          "No se pudo registrar el usuario."
      );
      setGuardando(false);
    }
  };

  return (
    <div className="register-container">
      <form onSubmit={handleSubmit} className="register-card">
        <div className="register-brand-row">
          <div className="register-logo">UTR</div>
          <div>
            <div className="register-brand-name">Labs UTR</div>
            <div className="register-brand-sub">Control de cómputo universitario</div>
          </div>
        </div>

        <span className="register-eyebrow">ÚNETE A LABORATORIOS UTR</span>
        <h2 className="register-title">Crea tu cuenta.</h2>
        <p className="register-subtitle">
          Usa tus datos institucionales para comenzar.
        </p>

        {error && <div className="register-error">{error}</div>}

        <div className="register-group">
          <label htmlFor="nombre" className="register-label">
            Nombre completo
          </label>
          <input
            id="nombre"
            type="text"
            name="nombre"
            value={formData.nombre}
            onChange={handleChange}
            disabled={guardando}
            className="register-input"
            placeholder="Tu nombre y apellidos"
          />
        </div>

        <div className="register-group">
          <label htmlFor="matricula" className="register-label">
            Matrícula
          </label>
          <input
            id="matricula"
            type="text"
            name="matricula"
            value={formData.matricula}
            onChange={handleChange}
            disabled={guardando}
            className="register-input"
            placeholder="Ej. 21000123"
          />
        </div>

        <div className="register-group">
          <label htmlFor="email" className="register-label">
            Correo institucional
          </label>
          <input
            id="email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            disabled={guardando}
            className="register-input"
            placeholder="nombre@utr.edu.mx"
          />
        </div>

        <div className="register-group">
          <label htmlFor="password" className="register-label">
            Contraseña
          </label>
          <div className="register-password-row">
            <input
              id="password"
              type={mostrarPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              disabled={guardando}
              className="register-password-input"
              placeholder="Mínimo 8 caracteres"
            />
            <button
              type="button"
              onClick={() => setMostrarPassword((prev) => !prev)}
              className="register-toggle-btn"
            >
              {mostrarPassword ? "Ocultar" : "Mostrar"}
            </button>
          </div>
        </div>

        <div className="register-group">
          <label htmlFor="confirmPassword" className="register-label">
            Confirmar contraseña
          </label>
          <input
            id="confirmPassword"
            type={mostrarPassword ? "text" : "password"}
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={handleChange}
            disabled={guardando}
            className="register-input"
            placeholder="Repite tu contraseña"
          />
        </div>

        <button type="submit" disabled={guardando} className="register-button">
          {guardando ? "Creando cuenta..." : "Crear cuenta →"}
        </button>

        <p className="register-footer">
          ¿Ya tienes una cuenta?{" "}
          <Link to="/login" className="register-link">
            Acceder
          </Link>
        </p>
      </form>
    </div>
  );
};

export default Register;