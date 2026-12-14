/* Taller — escena vacía para modelar desde cero con el motor de housemaker (Maxi 12/12/2026): dibujar perfiles 2D, extruirlos y
   empujar o tirar caras, con sólidos separados. Lo que se modela no vive acá: se guarda en la base del artifact (colección «solidos»,
   un documento por sólido o boceto). Esta tabla sólo tiene lo que el motor espera de toda escena (META, NIVELES, LOCALES, DUDAS, CAMBIOS). */
export const META = { nombre: 'Taller', version: '0.2.0', fecha: '2026-12-13', lugar: 'Ingeniero Maschwitz', resumen: 'Modelado libre: dibujar un perfil, extruirlo y empujar o tirar sus caras. Sólidos separados, sin pegarse entre sí.' };
export const NIVELES = { PB: { nombre: 'Piso', z: 0 } };
export const LOCALES = [];
export const DUDAS = [];
export const CAMBIOS = [
  { fecha: '13/12/2026', v: '0.2.0', txt: 'Estirar (antes «Empujar / tirar») pasa a la tecla P y usa el botón Estirar de la barra, uno solo (en esta página la perspectiva se cambia desde «Cámara y luz»). Enganche al estirar y al mover: si el cursor se apoya en un vértice o una arista a la vista, llega justo hasta ahí. Mover (M): un sólido, un boceto o un segmento, derecho por un eje; Tab cambia entre X, altura y Z. Tab con Línea, Rectángulo o Círculo fuera de una cara: cambia el plano de dibujo (piso, vertical de frente, vertical de costado). Booleanas entre sólidos: Unir, Restar e Intersecar. Modo + tocando Ctrl: en vez de mover la cara, le agrega una sección nueva con su mismo contorno. Dibujar sobre una cara: el plano ya no queda clavado en el del primer clic; si arrancás en una arista, el perfil cae en la cara hacia la que movés el cursor, y la cara elegida se tiñe.' },
  { fecha: '12/12/2026', v: '0.1.0', txt: 'Primera versión del modelado libre: Línea (L), Rectángulo (R) y Círculo (C) dibujan un perfil sobre el piso o sobre cualquier cara plana; Empujar / tirar (T) lo extruye y mueve las caras de los sólidos (sobre un sólido: hacia afuera suma, hacia adentro hace un hueco). Medida exacta escribiendo el número y Enter. Cada sólido es una pieza aparte (SO-01…), con su ficha; nada se pega. Se guarda solo.' },
];
