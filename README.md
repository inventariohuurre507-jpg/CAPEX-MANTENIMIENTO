<<<<<<< HEAD
# CAPEX & Mantenimiento

App web personal (sin login) para reemplazar el set de Excel de seguimiento de
proyectos CAPEX y mejoras de mantenimiento: cronograma (Gantt), capital
follow-up, financiero (ahorro/payback) y dashboard ejecutivo.

Stack: Next.js (App Router) + TypeScript + Prisma + PostgreSQL + Tailwind.

## Setup

1. Instala dependencias (ya hecho si acabas de clonar):
   ```
   npm install
   ```
2. Copia `.env.example` a `.env` y completa el usuario/contraseña reales del
   Postgres de `192.168.1.25:5432`, base **`capex`** (dedicada, separada de
   `Sistema_Huurre`, cero riesgo de chocar con tablas de otros sistemas).
   **Nunca commitees `.env`** (ya está en `.gitignore`).
3. Corre la migración inicial (crea todas las tablas en el schema `public`
   de la base `capex`):
   ```
   npx prisma migrate dev --name init
   ```
5. Arranca el servidor de desarrollo:
   ```
   npm run dev
   ```

## Módulos

- **Módulo 1 — `/capex/[code]`**: cronograma Gantt por proyecto CAPEX. Fases y
  actividades libres por proyecto, con series Planned y Real Execution (start
  en semana relativa al inicio del proyecto, duración en semanas, % avance).
- **Módulo 2 — `/maintenance/[code]`**: cronograma (fechas calendario) de
  proyectos de mejora de mantenimiento, independiente de CAPEX Code, más
  costos por proveedor (real vs. equivalente local, con diferencia calculada).
- **Módulo 3 — Información Financiera**: formulario de ahorro/payback
  estimado y real, embebido en cada página de detalle de proyecto (CAPEX o
  Mantenimiento).
- **Módulo 4 — Capital Follow Up**: ledger de presupuesto/pagos por CAPEX
  Code, embebido en `/capex/[code]`. El monto positivo es presupuesto,
  negativo es pago/gasto ejecutado; Budget y Actual Expense del dashboard se
  calculan sumando esas filas (no se duplican en otro lado).
- **Módulo 5 — `/dashboard` y `/dashboard/maintenance`**: resumen ejecutivo
  agrupado en Closed / Ongoing / Upcoming, con todos los cálculos (% de
  progreso, % de ejecución de budget, avance/atraso en días, fase actual)
  hechos en backend (`src/lib/calc.ts`), no hardcodeados en el frontend.

## Notas técnicas

- `startDate` en `CapexProject` es la fecha de kickoff usada solo para
  traducir el Gantt de semanas relativas a fechas de calendario en el
  dashboard.
- Un `FinancialRecord` (Módulo 3) pertenece a exactamente un proyecto CAPEX o
  de mantenimiento (nunca ambos); eso se valida en las server actions
  (`src/lib/actions/financial.ts`), no en el schema.
- Payback se guarda con una unidad explícita (`MONTHS` o `YEARS`) por
  registro.
=======
# CAPEX-MANTENIMIENTO
>>>>>>> fb033404d388c438c78db62d1f6cd1ef12ad7c1f
