import { Link } from "react-router-dom";

import Nav from "../components/Nav";
import Footer from "../components/Footer";
import Imagen from "../components/Imagen";
import Card from "../components/Card";
import { useState } from "react";

function Inicio() {
    // este es el Padre que llega a conservar el servicio que el hijo (Card) le informó.
    const [servicioSeleccionado, setServicioSeleccionado] = useState("");
    // estado booleano que un botón nuevo modifica al hacer clic.
    const [mostrarHorario, setMostrarHorario] = useState(false);

    return (
        <>
            <Nav />
            {/* ======================
                PRINCIPAL
                imagen1
            ========================== */}

            <section className="hero">
                <div className="hero-contenido">
                    <span className="hero-etiqueta">
                        ATENCIÓN MÉDICA
                    </span>

                    <h1>
                        Tu salud,
                        <span>nuestra prioridad.</span>
                    </h1>
                    <p>
                        Bienvenido a Clínica Privada.
                        Conoce nuestros servicios y solicita una
                        consulta. Recepción te ayudará a coordinar
                        y confirmar tu atención.
                    </p>

                    <div className="hero-botones">
                        <Link to="/portal#solicitud" className="boton-principal">
                            Solicitar consulta
                            <span>→</span>
                        </Link>

                        <Link to="/portal" className="boton-secundario">
                            Ir al portal paciente
                        </Link>
                    </div>
                </div>

                <div className="hero-imagen">
                    <Imagen nombre="1" alt="Clínica Privada" />
                    <div className="hero-overlay"></div>
                    <div className="hero-badge">
                        <div className="badge-icono">
                            +
                        </div>
                        <div>
                            <strong>
                                Clínica Privada
                            </strong>

                            <span>
                                Atención profesional
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* ============= SERVICIOS ===================== */}

            <section className="servicios">
                <div className="titulo-seccion">
                    <span>
                        NUESTROS SERVICIOS
                    </span>

                    <h2>
                        Gestión médica en un solo lugar
                    </h2>

                    <p>
                        Elige una especialidad y envía tu solicitud
                        de consulta a recepción.
                    </p>
                </div>

                <div className="cards">

                    {/* imagen2 */}

                    <Card
                        imagen="2"
                        titulo="Medicina General"
                        contenido="Atención primaria y orientación para el cuidado de tu salud."
                        enlace="/portal#solicitud"
                        onSeleccionar={setServicioSeleccionado}
                    />

                    {/* imagen3 */}

                    <Card
                        imagen="3"
                        titulo="Cardiología"
                        contenido="Solicita una consulta para el cuidado de tu salud cardiovascular."
                        enlace="/portal#solicitud"
                        onSeleccionar={setServicioSeleccionado}
                    />

                    {/* imagen4 */}

                    <Card
                        imagen="4"
                        titulo="Pediatría"
                        contenido="Atención médica enfocada en el bienestar de niñas y niños."
                        enlace="/portal#solicitud"
                        onSeleccionar={setServicioSeleccionado}
                    />

                    {/* imagen5 */}
                    <Card
                        imagen="5"
                        titulo="Traumatología"
                        contenido="Orientación y atención para lesiones y movilidad."
                        enlace="/portal#solicitud"
                        onSeleccionar={setServicioSeleccionado}
                    />
                </div>

                {servicioSeleccionado && (
                    <div className="servicio-seleccionado" role="status">
                        <p>
                            Servicio seleccionado: <strong>{servicioSeleccionado}</strong>
                        </p>
                        {/*este boton cambia el estado booleano de visibilidad. */}
                        <button
                            type="button"
                            className="boton-secundario"
                            onClick={() => setMostrarHorario((visible) => !visible)}
                        >
                            {mostrarHorario ? "Ocultar horario" : "Mostrar horario de atención"}
                        </button>
                        {mostrarHorario && (
                            <p className="horario-servicio">
                                Elige un profesional y una fecha en el portal para ver los horarios disponibles.
                            </p>
                        )}
                    </div>
                )}
            </section>

            {/* =========== INFORMACIÓN =================== */}

            <section className="informacion">
                <div className="informacion-texto">
                    <span>
                        CLÍNICA PRIVADA
                    </span>

                    <h2>
                        Atención coordinada por nuestro equipo.
                    </h2>

                    <p>
                        Envía tu solicitud desde el portal paciente.
                        Recepción se comunicará contigo para coordinar
                        el horario y confirmar la consulta.
                    </p>

                </div>

                <div className="estadisticas">

                    <div className="estadistica">
                        <strong>4</strong>
                        <span>Especialidades</span>
                    </div>

                    <div className="estadistica">
                        <strong>7 días</strong>
                        <span>Reservas en línea</span>
                    </div>

                    <div className="estadistica">
                        <strong>1:1</strong>
                        <span>Atención cercana</span>
                    </div>
                </div>
            </section>

            {/* ============= LLAMADA FINAL=========== */}

            <section className="cta">
                <div>
                    <h2>
                        ¿Necesitas una consulta médica?
                    </h2>
                    <p>
                        Envía tu solicitud y recepción te ayudará
                        a confirmar tu atención.
                    </p>
                </div>

                <Link to="/portal#solicitud" className="cta-boton">
                    Solicitar consulta →
                </Link>
            </section>
            <Footer />

        </>
    );
}

export default Inicio;