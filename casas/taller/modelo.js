/* Taller — escena vacía para modelar desde cero con el motor de housemaker (Maxi 12/12/2026): dibujar perfiles 2D, extruirlos y
   empujar o tirar caras, con sólidos separados. Lo que se modela no vive acá: se guarda en la base del artifact (colección «solidos»,
   un documento por sólido o boceto). Esta tabla sólo tiene lo que el motor espera de toda escena (META, NIVELES, LOCALES, DUDAS, CAMBIOS). */
export const META = { nombre: 'Taller', version: '0.1.0', fecha: '2026-12-12', lugar: 'Ingeniero Maschwitz', resumen: 'Modelado libre: dibujar un perfil, extruirlo y empujar o tirar sus caras. Sólidos separados, sin pegarse entre sí.' };
export const NIVELES = { PB: { nombre: 'Piso', z: 0 } };
export const LOCALES = [];
export const DUDAS = [];
export const CAMBIOS = [
  { fecha: '12/12/2026', v: '0.1.0', txt: 'Primera versión del modelado libre: Línea (L), Rectángulo (R) y Círculo (C) dibujan un perfil sobre el piso o sobre cualquier cara plana; Empujar / tirar (T) lo extruye y mueve las caras de los sólidos (sobre un sólido: hacia afuera suma, hacia adentro hace un hueco). Medida exacta escribiendo el número y Enter. Cada sólido es una pieza aparte (SO-01…), con su ficha; nada se pega. Se guarda solo.' },
];
