#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"
base="$PWD"
export PATH="$base/.bin:$PATH" KUBECONFIG="$base/.local/kubeconfig"
mkdir -p .local .bin evidencias
paso=${1:-revisar}
case "$paso" in
  revisar|cluster|desplegar|registro|escalar|configurar|persistencia|diagnostico|empacar) ;;
  *) echo "Paso desconocido. Consulta README.md"; exit 1;;
esac
if [[ "$paso" != empacar ]]; then
  exec > >(tee -a "evidencias/$paso.log") 2>&1
  echo "=== $paso | $(date -u '+%F %T UTC') ==="
fi
trap 'echo "Paso interrumpido en la línea $LINENO. Revisa el mensaje anterior."' ERR
k() { echo "+ kubectl $*" >&2; kubectl --context kind-notas-utpl -n notas-utpl "$@"; }
esperar() { k rollout status deployment/"$1" --timeout=240s; }
estado() { k get deployments,pods,svc,pvc; }
consultar() { k exec deployment/consultas -- node src/cliente.js servicio; }
replicas() {
  local lista pod cuenta=0
  lista=$(k get pods -l app=consultas --no-headers | awk '$2=="1/1" && $3=="Running" {print $1}')
  for pod in $lista; do
    k exec "$pod" -- node src/cliente.js pod "$1"
    cuenta=$((cuenta+1))
  done
  [[ "$cuenta" == "$2" ]] || { echo "Se esperaban $2 réplicas listas. Hay $cuenta."; return 1; }
}
instalar() {
  local archivo=$1 url=$2 suma
  curl -fLsS --retry 3 "$url" -o ".bin/$archivo.tmp"
  local ext=sha256
  if [[ "$archivo" == kind ]]; then ext=sha256sum; fi
  suma=$(curl -fLsS --retry 3 "$url.$ext" | awk 'NR==1{print $1}')
  echo "$suma  .bin/$archivo.tmp" | sha256sum --check
  chmod +x ".bin/$archivo.tmp"
  mv ".bin/$archivo.tmp" ".bin/$archivo"
}
case "$paso" in
revisar)
  uname -sm
  df -h .
  for t in docker curl sha256sum python3; do command -v "$t"; done
  docker version --format 'Docker cliente {{.Client.Version}} | servidor {{.Server.Version}}'
  echo "Diagnóstico terminado. No se creó ningún clúster."
  ;;
cluster)
  docker info >/dev/null
  case "$(uname -m)" in x86_64) arch=amd64;; aarch64|arm64) arch=arm64;; *) exit 1;; esac
  [[ "$(uname -s)" == Linux ]] || { echo "Usa una terminal Linux."; exit 1; }
  if [[ ! -x .bin/kind ]]; then instalar kind "https://github.com/kubernetes-sigs/kind/releases/download/v0.30.0/kind-linux-$arch"; fi
  if [[ ! -x .bin/kubectl ]]; then instalar kubectl "https://dl.k8s.io/release/v1.34.0/bin/linux/$arch/kubectl"; fi
  kind version
  kubectl version --client
  if kind get clusters | grep -Fxq notas-utpl; then
    [[ -f "$KUBECONFIG" ]] || { echo "Ya hay otro clúster con ese nombre. Usa un Codespace nuevo."; exit 1; }
  else
    kind create cluster --name notas-utpl --wait 180s --kubeconfig "$KUBECONFIG"
  fi
  k get nodes
  k get storageclass
  ;;
desplegar)
  k get nodes
  docker build --progress=plain -t notas-utpl:1.0 .
  kind load docker-image notas-utpl:1.0 --name notas-utpl
  k apply -f k8s/00-namespace.yaml
  k apply -f k8s/
  esperar cadena
  esperar consultas
  estado
  consultar
  ;;
registro)
  k exec deployment/cadena -- node src/cliente.js guardar 8
  replicas 1 3
  consultar
  ;;
escalar)
  k scale deployment/consultas --replicas=4
  esperar consultas
  estado
  replicas 1 4
  ;;
configurar)
  k scale deployment/consultas --replicas=3
  esperar consultas
  k patch configmap parametros --type merge -p '{"data":{"PERIODO":"T1 - revision docente"}}'
  k rollout restart deployment/consultas
  esperar consultas
  k get configmap parametros -o yaml
  k rollout history deployment/consultas
  k exec deployment/cadena -- node src/cliente.js guardar 9
  replicas 2 3
  estado
  consultar
  ;;
persistencia)
  echo "Antes de reiniciar el nodo"
  k get pods -l app=cadena
  k exec deployment/cadena -- node src/cliente.js nodo | tee .local/antes
  k rollout restart deployment/cadena
  esperar cadena
  k wait --for=condition=available deployment/consultas --timeout=180s
  echo "Después de reiniciar el nodo"
  k get pods -l app=cadena
  k exec deployment/cadena -- node src/cliente.js nodo | tee .local/despues
  diff -u .local/antes .local/despues
  replicas 2 3
  estado
  consultar
  echo "Misma dirección, versión y huella tras reemplazar el pod de la cadena."
  ;;
diagnostico)
  estado
  k get events --sort-by=.metadata.creationTimestamp | tail -25
  k logs deployment/cadena --tail=25 --pod-running-timeout=10s || true
  k logs -l app=consultas --tail=3 --prefix || true
  ;;
empacar)
  python3 - <<'PY'
from zipfile import ZipFile,ZIP_DEFLATED
from pathlib import Path
with ZipFile('UTPL_Kubernetes_Hector_Machado.zip','w',ZIP_DEFLATED) as z:
    for name in ['README.md','Dockerfile','package.json','practica.sh','.gitignore','.dockerignore']:
        z.write(name)
    for name in ['contracts','src','k8s','docs','evidencias']:
        for p in sorted(Path(name).rglob('*')):
            if p.is_file() and p.suffix.lower() in {'.sol','.js','.yaml','.md','.svg','.png','.jpg','.jpeg','.pdf','.docx','.log'}:
                z.write(p)
                print(p)
print('Paquete creado. Revisa que incluya el informe y los registros de ejecución.')
PY
  ;;
esac
