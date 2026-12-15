interface ImagenProps {
    nombre: string;
    alt: string;
    className?: string;
}

function Imagen({
    nombre,
    alt,
    className = ""
}: ImagenProps) {

    return (
        <img
            src={`/imagen${nombre}.jpg`}
            alt={alt}
            className={className}
        />
    );
}

export default Imagen;