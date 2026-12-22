# ERP POS

Base de datos para un ERP con punto de venta que comparten varias empresas sin verse entre sí, y una
demo de ventas con datos inventados.

**[Abrir la demo](https://erp-pos-demo-6urk.onrender.com)** · está en un plan gratuito: si nadie la ha
usado en un rato, la primera carga tarda cerca de medio minuto.

## Qué hay hoy

| Parte | Estado |
|---|---|
| **Base multiempresa** (`supabase/`) | Fase 1 lista: empresas, sedes, usuarios, roles, planes y suscripciones. 8 tablas y 108 pruebas |
| **Demo de ventas** (`demo/`) | Publicada. Cuatro negocios: celulares, licorería, minimercado y discoteca. 99 pruebas |
| Productos, inventario, ventas y caja en la base | Diseñados en [`docs/modelo-de-datos.md`](docs/modelo-de-datos.md), sin construir |

La demo y la base todavía no están conectadas. La demo guarda todo en la memoria del servidor, la
comparten todos los que la abren y la factura electrónica es simulada. El proyecto no tiene clientes
ni está en producción.

## Cómo se separan las empresas

La separación la hace cumplir PostgreSQL, no la aplicación. Si la aplicación olvida un filtro, la base
no entrega los datos de otra empresa.

- **RLS en todas las tablas.** Con RLS (seguridad por fila), PostgreSQL decide qué filas ve cada
  usuario. Una prueba falla si aparece una tabla sin RLS.
- **La empresa sale de la sesión.** `privado.empresa_actual()` la busca en `membresias` con
  `auth.uid()`. El navegador nunca la envía.
- **La API solo lee.** Un usuario únicamente puede editar el nombre y el teléfono de su propio perfil.
  Dar de alta gente o cambiar roles pasa por funciones que primero comprueban que quien llama es el
  dueño, y nadie puede cambiar su propia membresía.
- **Claves foráneas con la empresa incluida** `(empresa_id, sede_id)`: una fila de una empresa no puede
  apuntar a una sede de otra.

Las pruebas usan dos empresas, A y B. Un usuario de A intenta leer, editar y operar en B, y todo falla.

## Correrlo en local

### La base

Necesitas Node 20.9 o superior y Docker encendido.

```bash
npm ci
npx supabase start     # levanta Supabase en tu equipo
npm run db:reset       # borra la base local y aplica las migraciones y los datos de prueba
npm run db:test        # corre las 108 pruebas (pgTAP)
```

### La demo

No necesita base de datos ni credenciales.

```bash
cd demo
npm ci
npm run dev            # http://localhost:3000
npm test               # 99 pruebas (Vitest)
```

Las pruebas en el navegador, las variables de entorno y el despliegue están en
[`demo/README.md`](demo/README.md).

## Tecnologías

| Parte | Con qué |
|---|---|
| Base | PostgreSQL 17 en Supabase, RLS, funciones en SQL y PL/pgSQL, pgTAP |
| Demo | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Vitest, Playwright |

## Dónde está cada cosa

| Ruta | Qué es |
|---|---|
| [`supabase/migrations/`](supabase/migrations) | Tablas, políticas y funciones |
| [`supabase/tests/database/`](supabase/tests/database) | Pruebas de estructura, aislamiento, membresías y suscripción |
| [`docs/modelo-de-datos.md`](docs/modelo-de-datos.md) | Modelo de datos vigente y el registro de decisiones |
| [`docs/superpowers/`](docs/superpowers) | Diseño y plan de cada fase |
| [`ERP POS.md`](ERP%20POS.md) | De dónde salió la idea. Es historia: no refleja las decisiones nuevas |

## Autor

**Erick Raúl Gutiérrez Téllez** · [github.com/eri323](https://github.com/eri323)
