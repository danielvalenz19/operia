# Seguridad de ARM

El backend valida titularidad, capacidad, sucursal, versión y, en atención, el contexto de conversación. RLS guarda versiones y ejecuciones por empresa. La función privilegiada de cola devuelve IDs y actor para procesar cada trabajo bajo los permisos actuales. La llamada a OpenAI permite una sola selección de herramienta con esquema estricto. El backend vuelve a validar esa selección y construye los resultados con datos reales. [Function calling](https://developers.openai.com/api/docs/guides/function-calling)

El entorno debe habilitar explícitamente credenciales y la versión debe autorizar el modelo. Solo se usa con preguntas ficticias de Playground. `store: false` controla persistencia de Responses. Cualquier retención contractual se revisa con el proveedor antes de un piloto.
