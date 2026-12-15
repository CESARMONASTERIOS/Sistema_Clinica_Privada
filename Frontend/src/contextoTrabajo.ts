import { createContext, useContext } from 'react';
import type { Persona } from './api';
export type Opcion = { v: string | number; t: string };
export type Campo = {
  k: string;
  t: string;
  tipo?: string;
  opciones?: (Opcion | string)[];
  valor?: string | number;
  opt?: boolean;
  min?: string | number;
  max?: string | number;
  patron?: string;
  largo?: number;
};
export type Valores = Record<string, string>;
export type Pregunta = {
  titulo: string;
  texto?: string;
  campos?: Campo[];
  boton?: string;
  enviar: (v: Valores) => Promise<unknown>;
};
type Estado = {
  u: Persona;
  version: number;
  refrescar: () => void;
  preguntar: (p: Pregunta) => void;
  notificar: (s: string) => void;
};
export const Contexto = createContext<Estado>(null!);
export const useTrabajo = () => useContext(Contexto);
export const motivo: Campo = { k: 'motivo', t: 'Motivo', tipo: 'textarea', min: 3, largo: 200 };
