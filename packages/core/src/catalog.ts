import { ICONS, ICON_NAMES } from './icons.ts'

/** Library categories: Esquema first, then the order of the Iconos boards. The id is the prefix of each component id. */
export const CATEGORIES = [
  { id: 'scheme', name: 'Esquema', color: '#7b3fbf' },
  { id: 'k8s', name: 'Kubernetes y OpenShift', color: '#4f57d8' },
  { id: 'app', name: 'Aplicaciones', color: '#7b3fbf' },
  { id: 'data', name: 'Datos', color: '#1d8657' },
  { id: 'net', name: 'Red y bordes', color: '#1c6fb0' },
  { id: 'msg', name: 'Mensajería y eventos', color: '#9a6500' },
  { id: 'sec', name: 'Seguridad e identidad', color: '#cf3535' },
  { id: 'cloud', name: 'Cloud e infraestructura', color: '#5c606e' },
  { id: 'people', name: 'Personas y clientes', color: '#b02a78' },
  { id: 'ops', name: 'Entrega y observabilidad', color: '#0f7a86' },
] as const
export type CategoryId = (typeof CATEGORIES)[number]['id']

/** Node outlines, from the "Formas por tipo" and "Formas: bases de datos, colas y topics" boards. */
export type ShapeId =
  | 'box'
  | 'hexagon'
  | 'portal'
  | 'wedge'
  | 'ellipse'
  | 'parallelogram'
  | 'cloud'
  | 'bucket'
  | 'window'
  | 'pill'
  | 'cylinder'
  | 'queue'
  | 'topic'

/** Container looks, from the "Enrutado y contenedores" board. */
export type ContainerStyle = 'namespace' | 'cluster' | 'zone' | 'group' | 'panel'

/** Generic shapes of the "Esquema" category, from the "Formas de esquema" board. */
export type SchemeKind = 'card' | 'block' | 'command' | 'value' | 'tag'

export interface ComponentInfo {
  id: string
  name: string
  category: CategoryId
  shape: ShapeId
  container?: ContainerStyle
  /** Set on the scheme shapes, which draw without an icon. */
  scheme?: SchemeKind
  /** Default size, in px. */
  size: { w: number; h: number }
  /** Product names and synonyms that find this component in search. */
  keywords: string[]
}

export const NODE_SIZE = { w: 192, h: 64 }
export const CONTAINER_SIZE = { w: 480, h: 340 }

const SHAPE_SIZE: Partial<Record<ShapeId, { w: number; h: number }>> = {
  cloud: { w: 216, h: 84 },
  bucket: { w: 192, h: 76 },
  cylinder: { w: 192, h: 88 },
  queue: { w: 232, h: 64 },
  topic: { w: 232, h: 64 },
}

const SHAPES: Record<string, ShapeId> = {
  'k8s.pod': 'hexagon',
  'k8s.deployment': 'hexagon',
  'k8s.job': 'hexagon',
  'net.gateway': 'portal',
  'net.lb': 'wedge',
  'net.router': 'ellipse',
  'net.switch': 'ellipse',
  'app.function': 'parallelogram',
  'cloud.cloud': 'cloud',
  'data.bucket': 'bucket',
  'app.webapp': 'window',
  'people.browser': 'window',
  'people.user': 'pill',
  'people.team': 'pill',
  'data.database': 'cylinder',
  'data.docdb': 'cylinder',
  'data.warehouse': 'cylinder',
  'msg.queue': 'queue',
  'msg.topic': 'topic',
}

const CONTAINERS: Record<string, ContainerStyle> = {
  'k8s.cluster': 'cluster',
  'k8s.namespace': 'namespace',
  'cloud.region': 'cluster',
  'cloud.zone': 'zone',
  'cloud.vpc': 'zone',
  group: 'group',
}

const KEYWORDS: Record<string, string[]> = {
  'k8s.route': ['ingress', 'openshift'],
  'k8s.cluster': ['openshift', 'eks', 'gke', 'aks'],
  'app.api': ['rest', 'grpc', 'graphql'],
  'app.function': ['lambda', 'serverless', 'cloud functions'],
  'app.webapp': ['spa', 'frontend', 'react'],
  'data.database': ['postgres', 'postgresql', 'mysql', 'oracle', 'sql server', 'sql'],
  'data.docdb': ['mongodb', 'dynamodb', 'couchdb', 'firestore'],
  'data.cache': ['redis', 'memcached', 'valkey'],
  'data.bucket': ['s3', 'gcs', 'minio', 'blob'],
  'data.warehouse': ['snowflake', 'bigquery', 'redshift'],
  'data.search': ['elasticsearch', 'opensearch', 'solr'],
  'net.gateway': ['kong', 'apigee', 'api gateway'],
  'net.lb': ['haproxy', 'alb', 'nlb', 'balanceador'],
  'net.cdn': ['cloudflare', 'cloudfront', 'akamai'],
  'net.proxy': ['nginx', 'envoy', 'traefik'],
  'net.mesh': ['istio', 'linkerd'],
  'msg.queue': ['rabbitmq', 'sqs', 'activemq', 'kafka', 'cola de kafka'],
  'msg.topic': ['kafka', 'kafka topic', 'sns', 'pubsub', 'pub/sub'],
  'msg.stream': ['kafka', 'kinesis', 'pulsar', 'redpanda'],
  'msg.eventbus': ['eventbridge', 'nats'],
  'sec.identity': ['keycloak', 'okta', 'auth0', 'oidc', 'sso', 'entra'],
  'sec.kms': ['vault', 'secrets'],
  'cloud.cloud': ['aws', 'azure', 'gcp', 'google cloud'],
  'ops.repo': ['git', 'github', 'gitlab'],
  'ops.pipeline': ['jenkins', 'github actions', 'gitlab ci', 'argo'],
  'ops.metrics': ['prometheus', 'datadog'],
  'ops.logs': ['loki', 'elk', 'splunk'],
  'ops.traces': ['jaeger', 'tempo', 'opentelemetry'],
  'ops.dashboard': ['grafana', 'kibana'],
  'ops.iac': ['terraform', 'pulumi', 'helm'],
}

/** Older ids kept so existing documents still render with the right look. */
const ALIASES: Record<string, string> = {
  'data.postgres': 'data.database',
  'msg.kafka': 'msg.stream',
}

function build(id: string, name: string): ComponentInfo {
  const category = id.split('.')[0] as CategoryId
  const container = CONTAINERS[id]
  const shape = SHAPES[id] ?? 'box'
  const size = container ? CONTAINER_SIZE : (SHAPE_SIZE[shape] ?? NODE_SIZE)
  return { id, name, category, shape, size, keywords: KEYWORDS[id] ?? [], ...(container ? { container } : {}) }
}

const scheme = (kind: SchemeKind, name: string, size: { w: number; h: number }, keywords: string[]): ComponentInfo => ({
  id: `scheme.${kind}`,
  name,
  category: 'scheme',
  shape: 'box',
  scheme: kind,
  size,
  keywords,
})

export const catalog: ComponentInfo[] = [
  ...Object.entries(ICON_NAMES).map(([id, name]) => build(id, name)),
  { id: 'group', name: 'Grupo', category: 'cloud', shape: 'box', container: 'group', size: CONTAINER_SIZE, keywords: ['agrupar'] },
  { id: 'scheme.panel', name: 'Panel', category: 'scheme', shape: 'box', container: 'panel', size: CONTAINER_SIZE, keywords: ['pestaña', 'contenedor', 'agrupar'] },
  scheme('card', 'Tarjeta', { w: 240, h: 92 }, ['pestaña', 'título']),
  scheme('block', 'Bloque', { w: 144, h: 64 }, ['caja', 'título']),
  scheme('command', 'Comando', { w: 240, h: 64 }, ['terminal', 'shell', 'código']),
  scheme('value', 'Valor', { w: 112, h: 88 }, ['dato', 'cifra', 'métrica']),
  scheme('tag', 'Etiqueta', { w: 96, h: 24 }, ['chip', 'pastilla']),
]

const byId = new Map(catalog.map((c) => [c.id, c]))

export function componentInfo(type: string): ComponentInfo {
  const known = byId.get(type) ?? byId.get(ALIASES[type] ?? '')
  if (known) return known
  const prefix = type.split('.')[0]
  const category = (CATEGORIES.some((c) => c.id === prefix) ? prefix : 'cloud') as CategoryId
  return { id: type, name: type, category, shape: 'box', size: NODE_SIZE, keywords: [] }
}

/** Icon artwork for a type, falling back to a plain square. */
export function iconFor(type: string): string {
  const id = byId.has(type) ? type : ALIASES[type]
  return (id && ICONS[id]) || '<rect x="5" y="5" width="14" height="14" rx="3" fill="{c}" fill-opacity="0.2"/>'
}

export function categoryName(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)!.name
}

export function isContainer(type: string): boolean {
  return componentInfo(type).container !== undefined
}
