import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";

import "./index.css";
import "./App.css";

// React monta una sola vez el componente raiz. StrictMode ayuda a detectar
// efectos secundarios durante el desarrollo y no cambia las rutas de negocio.
ReactDOM.createRoot(
    document.getElementById("root")!
).render(

    <React.StrictMode>

        <App />

    </React.StrictMode>

);