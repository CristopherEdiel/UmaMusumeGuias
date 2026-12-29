PLANIFICADOR DE HERENCIAS — INSTALACIÓN

1. Sube la carpeta PlanificadorHerencias completa a:
   assets/Funcionalidades/PlanificadorHerencias/

2. Mantén esta estructura:
   PlanificadorHerencias/
   ├── index.html
   ├── css/herencias.css
   └── js/
       ├── app.js
       ├── config.js
       ├── catalogo.js
       ├── arbol.js
       ├── factores.js
       ├── compatibilidad.js
       └── almacenamiento.js

3. El index.html puede alojarse fuera de GitHub. Carga CSS y JavaScript desde jsDelivr usando el repositorio UmaMusumeGuias.

4. El catálogo de personajes se consulta desde assets/json/CatalogoUmas.json. CatalogoSkills.json y catalog.json quedan disponibles para futuras funciones, pero no son necesarios para el árbol básico.

5. Las imágenes se consultan mediante el endpoint documentado de Umapyoi por char_id. La selección exacta del retrato depende del formato de respuesta de ese servicio; si el proveedor no devuelve una URL compatible, la tarjeta indicará que la imagen no está disponible. No se descargan ni guardan imágenes en tu repositorio.

6. La actualización automática está programada para las 14:00 de America/Mexico_City mientras la página permanezca abierta. No es un proceso de servidor: si se cierra la página, el navegador no puede ejecutar la actualización.

7. La compatibilidad aparece como pendiente. No se inventa una puntuación: falta integrar una tabla y fórmula verificadas para el servidor JP.

8. Si el hosting aplica Content-Security-Policy, permite al menos cdn.jsdelivr.net, db.umapyoi.net y fonts.googleapis.com.
