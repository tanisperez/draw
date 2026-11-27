import { parseAllDocuments, parse as parseYaml } from 'yaml'
import { uniqueId } from './ops.ts'
import type { Diagram, DiagramEdge, DiagramNode } from './schema.ts'

/**
 * "Generar desde código" from the Generar-vistas board: Kubernetes manifests
 * and docker-compose files become nodes and edges. Re-running it updates the
 * generated nodes and keeps whatever was drawn or moved by hand.
 */

export interface ManifestOptions {
  groupByNamespace: boolean
  hideSecrets: boolean
  includeConfigMaps: boolean
}

export interface ManifestResult {
  diagram: Diagram
  /** Resources read from the input. */
  resources: number
  /** Resources left out (unknown kinds, Secrets or ConfigMaps when hidden). */
  skipped: number
}

const KINDS: Record<string, string> = {
  Deployment: 'k8s.deployment',
  DeploymentConfig: 'k8s.deployment',
  DaemonSet: 'k8s.deployment',
  ReplicaSet: 'k8s.deployment',
  StatefulSet: 'k8s.statefulset',
  Job: 'k8s.job',
  CronJob: 'k8s.job',
  Pod: 'k8s.pod',
  Service: 'k8s.service',
  Ingress: 'k8s.route',
  Route: 'k8s.route',
  ConfigMap: 'k8s.configmap',
  Secret: 'k8s.configmap',
  PersistentVolumeClaim: 'k8s.volume',
}

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)

interface Resource {
  kind: string
  name: string
  namespace?: string
  doc: Obj
}

function podSpec(r: Resource): Obj {
  const spec = obj(r.doc.spec)
  if (r.kind === 'Pod') return spec
  if (r.kind === 'CronJob') return obj(obj(obj(obj(spec.jobTemplate).spec).template).spec)
  return obj(obj(spec.template).spec)
}

function podLabels(r: Resource): Obj {
  if (r.kind === 'Pod') return obj(obj(r.doc.metadata).labels)
  return obj(obj(obj(r.doc.spec).template).metadata).labels as Obj
}

/** Reads Kubernetes manifests (several documents, or List objects). */
export function generateFromKubernetes(source: string, options: ManifestOptions): ManifestResult {
  const resources: Resource[] = []
  for (const doc of parseAllDocuments(source)) {
    const value = obj(doc.toJS())
    const items = value.kind === 'List' ? arr(value.items).map(obj) : [value]
    for (const item of items) {
      const kind = str(item.kind)
      const meta = obj(item.metadata)
      const name = str(meta.name)
      if (kind && name) resources.push({ kind, name, namespace: str(meta.namespace), doc: item })
    }
  }

  let diagram: Diagram = { pianta: 1, nodes: [], edges: [] }
  const ids = new Map<string, string>()
  const key = (kind: string, name: string, ns?: string) => `${kind}/${ns ?? ''}/${name}`
  let skipped = 0

  const namespaces = new Set(resources.map((r) => r.namespace).filter((ns): ns is string => ns !== undefined))
  for (const r of resources) if (r.kind === 'Namespace') namespaces.add(r.name)
  if (options.groupByNamespace) {
    for (const ns of namespaces) {
      const id = uniqueId(diagram, `ns-${ns}`)
      ids.set(key('Namespace', ns), id)
      diagram = { ...diagram, nodes: [...diagram.nodes, { id, type: 'k8s.namespace', label: ns }] }
    }
  }

  for (const r of resources) {
    if (r.kind === 'Namespace') continue
    const type = KINDS[r.kind]
    if (!type || (r.kind === 'Secret' && options.hideSecrets) || ((r.kind === 'ConfigMap' || r.kind === 'Secret') && !options.includeConfigMaps)) {
      skipped++
      continue
    }
    const id = uniqueId(diagram, r.kind === 'Service' || r.kind === 'Route' || r.kind === 'Ingress' ? `${r.name}-${r.kind.toLowerCase()}` : r.name)
    ids.set(key(r.kind, r.name, r.namespace), id)
    const replicas = obj(r.doc.spec).replicas
    const node: DiagramNode = {
      id,
      type,
      label: r.name,
      sub: `${r.kind}${typeof replicas === 'number' && replicas > 1 ? ` · ×${replicas}` : ''}`,
      ...(options.groupByNamespace && r.namespace ? { in: ids.get(key('Namespace', r.namespace)) } : {}),
    }
    diagram = { ...diagram, nodes: [...diagram.nodes, node] }
  }

  const find = (kinds: string[], name: string | undefined, ns?: string) => {
    if (!name) return undefined
    for (const k of kinds) {
      const id = ids.get(key(k, name, ns)) ?? ids.get(key(k, name))
      if (id) return id
    }
    return undefined
  }
  const edges: DiagramEdge[] = []
  const link = (from: string | undefined, to: string | undefined, kind: DiagramEdge['kind']) => {
    if (from && to && from !== to && !edges.some((e) => e.from === from && e.to === to)) edges.push({ from, to, kind })
  }
  const workloads = resources.filter((r) => ['Deployment', 'DeploymentConfig', 'DaemonSet', 'ReplicaSet', 'StatefulSet', 'Job', 'CronJob', 'Pod'].includes(r.kind))

  for (const r of resources) {
    const self = ids.get(key(r.kind, r.name, r.namespace))
    if (!self) continue
    const spec = obj(r.doc.spec)
    if (r.kind === 'Route') link(self, find(['Service'], str(obj(spec.to).name), r.namespace), 'network')
    if (r.kind === 'Ingress') {
      for (const rule of arr(spec.rules).map(obj)) {
        for (const path of arr(obj(rule.http).paths).map(obj)) {
          const backend = obj(path.backend)
          link(self, find(['Service'], str(obj(backend.service).name) ?? str(backend.serviceName), r.namespace), 'network')
        }
      }
    }
    if (r.kind === 'Service') {
      // A Service points at the workloads whose pod labels match its selector.
      const selector = Object.entries(obj(spec.selector))
      if (selector.length > 0) {
        for (const w of workloads) {
          if (w.namespace !== r.namespace) continue
          const labels = podLabels(w)
          if (selector.every(([k, v]) => labels[k] === v)) link(self, ids.get(key(w.kind, w.name, w.namespace)), 'network')
        }
      }
    }
  }
  for (const w of workloads) {
    const self = ids.get(key(w.kind, w.name, w.namespace))
    const pod = podSpec(w)
    for (const volume of arr(pod.volumes).map(obj)) {
      link(self, find(['ConfigMap'], str(obj(volume.configMap).name), w.namespace), 'data')
      link(self, find(['Secret'], str(obj(volume.secret).secretName), w.namespace), 'security')
      link(self, find(['PersistentVolumeClaim'], str(obj(volume.persistentVolumeClaim).claimName), w.namespace), 'data')
    }
    for (const container of [...arr(pod.containers), ...arr(pod.initContainers)].map(obj)) {
      for (const from of arr(container.envFrom).map(obj)) {
        link(self, find(['ConfigMap'], str(obj(from.configMapRef).name), w.namespace), 'data')
        link(self, find(['Secret'], str(obj(from.secretRef).name), w.namespace), 'security')
      }
    }
    // StatefulSets declare their storage inline.
    for (const claim of arr(obj(w.doc.spec).volumeClaimTemplates).map(obj)) link(self, find(['PersistentVolumeClaim'], str(obj(claim.metadata).name), w.namespace), 'data')
  }
  diagram = { ...diagram, edges }
  return { diagram, resources: resources.length, skipped }
}

const COMPOSE_TYPES: [RegExp, string][] = [
  [/postgres|mysql|mariadb|oracle|mssql|cockroach/, 'data.database'],
  [/mongo|couch|dynamo/, 'data.docdb'],
  [/redis|memcached|valkey/, 'data.cache'],
  [/kafka|redpanda|pulsar/, 'msg.stream'],
  [/rabbitmq|activemq|nats/, 'msg.queue'],
  [/elasticsearch|opensearch/, 'data.search'],
  [/minio/, 'data.bucket'],
  [/nginx|traefik|envoy|haproxy|caddy/, 'net.proxy'],
  [/keycloak/, 'sec.identity'],
  [/prometheus/, 'ops.metrics'],
  [/grafana/, 'ops.dashboard'],
]

/** Reads a docker-compose file: services, their images and depends_on. */
export function generateFromCompose(source: string): ManifestResult {
  const doc = obj(parseYaml(source))
  const services = obj(doc.services)
  let diagram: Diagram = { pianta: 1, nodes: [], edges: [] }
  const ids = new Map<string, string>()
  for (const [name, raw] of Object.entries(services)) {
    const service = obj(raw)
    const image = str(service.image) ?? ''
    const type = COMPOSE_TYPES.find(([re]) => re.test(`${image} ${name}`.toLowerCase()))?.[1] ?? 'app.microservice'
    const id = uniqueId(diagram, name)
    ids.set(name, id)
    diagram = { ...diagram, nodes: [...diagram.nodes, { id, type, label: name, ...(image ? { sub: image } : {}) }] }
  }
  const edges: DiagramEdge[] = []
  for (const [name, raw] of Object.entries(services)) {
    const deps = obj(raw).depends_on
    const targets = Array.isArray(deps) ? deps.map(String) : Object.keys(obj(deps))
    for (const target of targets) {
      const to = ids.get(target)
      const toType = diagram.nodes.find((n) => n.id === to)?.type ?? ''
      if (to) edges.push({ from: ids.get(name)!, to, kind: toType.startsWith('data.') ? 'data' : toType.startsWith('msg.') ? 'event' : 'sync' })
    }
  }
  return { diagram: { ...diagram, edges }, resources: Object.keys(services).length, skipped: 0 }
}

/** True when the text looks like a docker-compose file rather than Kubernetes manifests. */
export function isCompose(source: string): boolean {
  return /^services:\s*$/m.test(source) && !/^kind:\s/m.test(source)
}

export interface MergeReport {
  added: number
  updated: number
}

/**
 * Brings generated nodes into a diagram. Nodes with the same id get the
 * generated type, label, subtitle and container but keep their position and
 * size; new nodes and edges are added; nothing drawn by hand is removed.
 */
export function mergeGenerated(current: Diagram, generated: Diagram): { diagram: Diagram; report: MergeReport } {
  const existing = new Map(current.nodes.map((n) => [n.id, n]))
  let added = 0
  let updated = 0
  const nodes = current.nodes.map((node) => {
    const fresh = generated.nodes.find((g) => g.id === node.id)
    if (!fresh) return node
    const next = { ...node, type: fresh.type, label: fresh.label, sub: fresh.sub, in: fresh.in ?? node.in }
    if (JSON.stringify(next) !== JSON.stringify(node)) updated++
    return next
  })
  for (const node of generated.nodes) {
    if (existing.has(node.id)) continue
    nodes.push(node)
    added++
  }
  const edges = [...current.edges]
  for (const edge of generated.edges) if (!edges.some((e) => e.from === edge.from && e.to === edge.to)) edges.push(edge)
  return { diagram: { ...current, nodes, edges }, report: { added, updated } }
}
