import { Link } from "react-router-dom";
import Imagen from "./Imagen";

interface CardProps {
    imagen: string;
    titulo: string;
    contenido: string;
    enlace: string;
    onSeleccionar?: (titulo: string) => void;
}

function Card({
    imagen,
    titulo,
    contenido,
    enlace,
    onSeleccionar
}: CardProps) {

    return (
        <article className="card">
            <div className="card-imagen">
                <Imagen
                    nombre={imagen}
                    alt={titulo}
                />
            </div>

            <div className="card-contenido">
                <h3>
                    {titulo}
                </h3>

                <p>
                    {contenido}
                </p>

                <Link
                    to={enlace}
                    className="card-enlace"
                >
                    Ver sección
                    <span>→</span>
                </Link>

                {/* Pregunta 1: al hacer clic, el hijo avisa al padre
                    ejecutando la función que recibió por prop. */}
                {onSeleccionar && (
                    <button
                        type="button"
                        className="card-seleccionar"
                        onClick={() => onSeleccionar(titulo)}>
                        Elegir este servicio
                    </button>
                )}
            </div>
        </article>
    );
}

export default Card;
