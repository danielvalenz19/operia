# Modelo de amenazas

| Frontera | Escenario | Control comprobable |
| --- | --- | --- |
| Navegador y móvil a API | Sesión inválida o escritura desde otro origen | Sesión Better Auth, comprobación del origen REST y reglas de acceso |
| Empresa y sucursal | Enumeración de datos ajenos | RLS, claves compuestas y comprobaciones de pertenencia |
| Proveedores y API | Evento sin firma, repetido o de otro ambiente | Firma, validación de asociación y restricciones de unicidad |
| Modelo y herramientas | Instrucción en una pregunta o un resultado fabricado | Lista cerrada, esquema estricto y lectura canónica del servidor |
| Copias y documentos | Acceso a respaldo o PDF ajeno | Copias aisladas y privilegios de documento por empresa |

Las pruebas se ejecutan con datos ficticios y no sustituyen la revisión de redes y credenciales del entorno real.
