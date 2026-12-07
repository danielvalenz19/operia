# Skills de diseño

| Skill | Aporte a Operia |
|---|---|
| Interface Design | Diseña flujos operativos y conserva las decisiones en DESIGN.md. |
| UI/UX Pro Max | Resuelve dudas concretas de interacción, accesibilidad y patrones. |
| shadcn | Aplica convenciones de componentes y sus variantes semánticas. |
| Web Design Guidelines | Revisa la interfaz implementada y devuelve hallazgos de accesibilidad y comportamiento. |
| Impeccable | Revisa densidad, jerarquía y consistencia de una pantalla funcional. |
| Taste Skill | Diseña y verifica la futura landing con la marca Sello. |
| Frontend Design de Anthropic | Explora conceptos para la landing o una demo comercial. |
| Uizze UI | Explora referencias ante una decisión de diseño concreta. |
| Design MD de Google Stitch | Documenta pantallas cuando haya un proyecto en Stitch. |
| Figma Implement Design | Traslada diseños aprobados cuando haya un archivo Figma y acceso mediante MCP. |

Las dos skills ya instaladas en el perfil son `ui-ux-pro-max` y `design-taste-frontend`. Las otras ocho se instalan para Operia bajo `.agents/skills`. Todas leen PRODUCT.md y DESIGN.md. Los patrones que se comprueben pasan a DESIGN.md. Los cambios de arquitectura o alcance se documentan en el registro del módulo. Después de instalar, Codex puede descubrir las skills nuevas en el siguiente turno.

La revisión de Inventario y la navegación aplicó Interface Design a la jerarquía y agrupación de módulos, UI/UX Pro Max al foco y el teclado, e Impeccable a tipografía, densidad y comprobación de capturas. Los cambios visuales y sus patrones quedaron en [DESIGN.md](../DESIGN.md).

Para reinstalar las ocho skills de proyecto, ejecuta `python3 scripts/install-design-skills.py` en un entorno con el instalador de skills de Codex. Los directorios instalados quedan en el entorno local.
