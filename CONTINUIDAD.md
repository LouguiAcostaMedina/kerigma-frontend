# Continuidad · Kerigma · frontend

**Corte documental:** 28 de diciembre de 2026. **Estado general:** Candidato de entrega.

React, Vite y TypeScript para miembros, iglesias, grupos, finanzas e importaciones.

## Punto de partida

- **Carpeta principal.** `codex/kerigma-import-ui-28d` en `99bd038`. Hay dos iconos sin seguimiento en `public/icons/`.
- **Base con el avance citado.** `codex-worktrees/kerigma-frontend-ii` → `codex/kerigma-fase-ii-frontend` en `4fe3817`.
- Las referencias Git son las observadas localmente al preparar esta entrega. Las pruebas corresponden al commit y al ambiente indicados en los informes.

## Estado por frente

| Estado | Frente | Trabajo realizado y evidencia |
| --- | --- | --- |
| Completado en QA | Exportaciones y auditoría | `1bc273b` conserva el sobre del listado, `ffaeae9` protege las celdas CSV y `4754172` incorpora filtros, páginas, error, correlación y CSV de la página. Se verificaron descargas en Chrome. |
| En validación | Importación accesible | `99bd038` trabaja foco y cancelación. En el candidato `4fe3817` bloquea el doble envío y anuncia la espera. ESLint focalizado y build aprobados, con aviso de tamaño del paquete principal. |
| En inicio | QA de pantallas y perfiles | Quedan recorridos completos de administración, finanzas, miembros, grupos, usuarios y actividades. |

## Roadmap para retomar

1. **P0.** Emparejar con backend `f69b3ad` y contrastar el comportamiento de la rama original y el candidato antes de integrar.
2. **P0.** Validar con teclado el foco, cancelación, errores por fila, doble confirmación, recuperación tras interrupción y descarga por iglesia.
3. **P1.** Recorrer finanzas y administración con los perfiles vigentes, incluidos tesorero y usuarios de otra iglesia. Repetir lint, build y prueba de roles.

## Verificación y referencias

`npm run lint`, `npm run build` y `npm run test:roles` según la rama. Ver [Kerigma backend](../backend/CONTINUIDAD.md).

- [Dossier de entrega del 27 de diciembre](../../../AcostaDev-Auditoria/2026-12-23/ACOSTADEV_HANDOVER_2026-12-27/03_KERIGMA.md)
- [Fase V de Codex](../../codex-worktrees/RESULTADO_CODEX_FASE_V_DESARROLLO_FUNCIONAL_28D.md) · [Backlog con criterios de aceptación](../../codex-worktrees/CODEX_BACKLOG_VIVO.md) · [Índice de continuidad](../../CONTINUIDAD_PROYECTOS.md)

**Escala.** No iniciado = trabajo pendiente sin implementación registrada. En inicio = análisis, diseño o prototipo. En desarrollo = implementación parcial. Desarrollo avanzado = funciones principales implementadas con pruebas focalizadas. En validación / candidato de entrega = revisión identificada con evidencia y aceptación pendiente. Completado = alcance descrito con criterio de cierre aprobado. Bloqueado señala una dependencia concreta.
