# claude-mods

Colección de mods para Claude Code.

## Mods

| Mod | Qué hace |
| --- | --- |
| [`token-meter`](mods/token-meter) | Barra de estado con tokens de contexto (🧠), % de uso y costo API (💰); toast al terminar cada respuesta con sus tokens y costo. |
| [`cache-meter`](mods/cache-meter) | Indicador de caché de prompts sobre el prompt (⚡ cuenta regresiva de 5 min, verde/amarillo/rojo; también en la barra de estado y con aviso al enfriarse) con sugerencia de continuar, `/compact` o `/clear`; `/cache` abre un panel con barra de tiempo, barra leído/escrito/nuevo de la última solicitud y tabla por turno. |

## Instalación

Dentro de una sesión de `claude`:

```
/plugin install token-meter --marketplace oscarcosmedev/claude-mods
```

Responde `y` para agregar el marketplace y elige el alcance (`user` para tenerlo en todas tus sesiones).
Para ver todos los mods disponibles: `/plugin marketplace add oscarcosmedev/claude-mods`.

## Desarrollo

Probar un mod sin instalarlo:

```
claude --plugin-dir ./mods/token-meter
```

Validar y probar:

```
claude plugin validate .
claude plugin test ./mods/token-meter
```

## Agregar un mod nuevo

1. Crea `mods/<nombre>/` con `.claude-plugin/plugin.json`, `hooks/hooks.json` y `hooks/register.ts`.
2. Regístralo en `.claude-plugin/marketplace.json`:
   ```json
   { "name": "<nombre>", "source": "./mods/<nombre>", "description": "..." }
   ```
3. Agrega una fila a la tabla de este README y ejecuta `claude plugin validate .`.
