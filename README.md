# Orquestación de un registro de calificaciones con Kubernetes

**ligrancoinformatica · Kubernetes y blockchain**

La aplicación permite registrar y corregir una calificación. Tres réplicas de una API consultan el mismo contrato en un nodo Ethereum local de laboratorio. Cada respuesta identifica el pod, la dirección del contrato, la versión y la huella del registro.

![Arquitectura del laboratorio](docs/arquitectura.png)

## Preparación

Se necesita un entorno Linux con Bash, Docker en funcionamiento y permiso para crear un nodo kind, acceso a Internet, curl, Python 3, sha256sum y Git. Se recomienda un Codespace nuevo con plantilla Blank, 2 núcleos, 8 GB de memoria y varios GB libres. No se requiere publicar puertos, usar una billetera personal ni acceder al sistema del colegio.

En un entorno nuevo con Git instalado, clonar el proyecto y revisar las herramientas disponibles.

```bash
git clone https://github.com/ligrancoinformatica/blockchain-calificaciones-kubernetes.git
cd blockchain-calificaciones-kubernetes
bash practica.sh revisar
```

Si el repositorio ya está abierto en Codespaces, ejecutar solo `bash practica.sh revisar` desde la raíz. Ejecutar cada paso por separado y comprobar la salida antes de continuar.

| Paso | Comando | Resultado que se comprueba |
|---|---|---|
| 1 | `bash practica.sh cluster` | Nodo en estado Ready y clase de almacenamiento predeterminada. |
| 2 | `bash practica.sh desplegar` | Construcción con pruebas del contrato, API 3/3, cadena 1/1, servicios y PVC Bound. Al iniciar por primera vez se espera la versión 0. |
| 3 | `bash practica.sh registro` | Transacción de la nota 8, bloque, versión 1 y coincidencia en las tres réplicas. |
| 4 | `bash practica.sh escalar` | Cambio 1. API 4/4 y la misma versión en los cuatro pods. |
| 5 | `bash practica.sh configurar` | Cambio 2. Vuelta a tres réplicas, cambio de ConfigMap y renovación gradual de los pods. Corrección a 9, versión 2, coincide8 falso y coincide9 verdadero. |
| 6 | `bash practica.sh persistencia` | Nombres del pod antes y después del reinicio. Deben coincidir dirección, huella y versión. Estado final 3/3 y 1/1. |

El script descarga kind v0.30.0 y kubectl v1.34.0 con sus sumas de verificación y los guarda en .bin. Usa el clúster notas-utpl y un archivo de conexión exclusivo en .local. Al construir la imagen se compila el contrato y se ejecutan comprobaciones sobre una cadena temporal. La imagen se carga en kind sin publicarla. Los manifiestos se aplican con kubectl. Los comandos y sus salidas se guardan en evidencias por paso. Revisar los registros antes de compartirlos.

## Comandos de inspección manual

Desde la carpeta del proyecto, en una misma terminal:

```bash
export PATH="$PWD/.bin:$PATH"
export KUBECONFIG="$PWD/.local/kubeconfig"
kubectl get nodes
kubectl -n notas-utpl get deployment,pods,svc,pvc
kubectl -n notas-utpl logs deployment/cadena --tail=20
kubectl -n notas-utpl exec deployment/consultas -- node src/cliente.js servicio
kubectl -n notas-utpl rollout history deployment/consultas
```

Para consultar los pasos exactos de creación, cambios y validación se puede abrir practica.sh. Si un paso falla tras crear el clúster, ejecutar `bash practica.sh diagnostico` y conservar la salida. Si la versión ya cambió, comprobarla antes de repetir una escritura. El contrato rechaza la misma huella consecutiva. Volver a aplicar los YAML restaura la configuración inicial, pero no borra el registro del volumen.

## Resultados de la práctica

Al aumentar de tres a cuatro réplicas, las cuatro devolvieron la misma huella para la versión 1 del registro. Tras actualizar la configuración y corregir la nota de 8 a 9, la consulta identificó la versión 2. El reemplazo del pod de la cadena mantuvo la dirección del contrato, la versión y la huella.

Los archivos de [Kubernetes](k8s/) definen los recursos del clúster. El código de la [aplicación](src/) incluye el cliente de consulta y las pruebas del contrato.

## Comandos de Kubernetes usados en los cambios

Estos comandos ya se ejecutan en los pasos escalar, configurar y persistencia. Se muestran para identificar cómo funciona cada uno. La secuencia completa, incluidas las esperas y comprobaciones, está en [practica.sh](practica.sh).

```bash
kubectl -n notas-utpl scale deployment/consultas --replicas=4
kubectl -n notas-utpl scale deployment/consultas --replicas=3
kubectl -n notas-utpl patch configmap parametros --type merge -p '{"data":{"PERIODO":"T1 - revision docente"}}'
kubectl -n notas-utpl rollout restart deployment/consultas
kubectl -n notas-utpl rollout status deployment/consultas
kubectl -n notas-utpl exec deployment/cadena -- node src/cliente.js guardar 9
kubectl -n notas-utpl rollout restart deployment/cadena
kubectl -n notas-utpl rollout status deployment/cadena
```

## Contrato y almacenamiento

El contrato [RegistroNotas](contracts/RegistroNotas.sol) comprueba la huella vigente para cada código. La API usa SHA-256 sobre el texto en UTF-8. Las dos entradas del ejemplo son `DEMO-001|PROGRAMACION|T1|8` y `DEMO-001|PROGRAMACION|T1|9`. La etiqueta de visualización del ConfigMap no altera el identificador del trimestre. La actualización de esa etiqueta y la escritura de la nota son operaciones independientes.

Ganache funciona dentro del proceso del nodo. El servicio cadena atiende consultas HTTP de lectura en el puerto 8545. Las escrituras solo se reciben en la interfaz local del pod por el puerto 9090. El volumen contiene la base de bloques y la dirección del contrato. Reiniciar el pod conserva esos archivos. Si se elimina el clúster local, el almacenamiento puede perderse. Las cuentas deterministas y los valores de verificación están destinados al laboratorio, sin conexión a la plataforma institucional.

## Herramientas de referencia

- [Guía de kind](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [Deployment](https://kubernetes.io/es/docs/concepts/workloads/controllers/deployment/)
- [ConfigMaps](https://kubernetes.io/es/docs/concepts/configuration/configmap/)
- [Volúmenes persistentes](https://kubernetes.io/es/docs/concepts/storage/persistent-volumes/)
- [Ganache](https://github.com/ConsenSys-archive/ganache)
