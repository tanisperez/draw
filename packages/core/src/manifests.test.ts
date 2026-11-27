import { describe, expect, it } from 'vitest'
import { generateFromCompose, generateFromKubernetes, isCompose, mergeGenerated, parseDiagram, serializeDiagram } from './index.ts'

const manifests = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-svc
  namespace: shop-api
spec:
  replicas: 3
  template:
    metadata:
      labels:
        app: orders
    spec:
      containers:
        - image: registry/orders:1.4
          envFrom:
            - configMapRef:
                name: orders-cfg
            - secretRef:
                name: orders-db
---
apiVersion: v1
kind: Service
metadata:
  name: orders-svc
  namespace: shop-api
spec:
  selector:
    app: orders
---
apiVersion: route.openshift.io/v1
kind: Route
metadata:
  name: orders
  namespace: shop-api
spec:
  to: { kind: Service, name: orders-svc }
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: orders-cfg
  namespace: shop-api
---
apiVersion: v1
kind: Secret
metadata:
  name: orders-db
  namespace: shop-api
`

const options = { groupByNamespace: true, hideSecrets: true, includeConfigMaps: true }

describe('generateFromKubernetes', () => {
  it('turns resources into nodes grouped by namespace and links them', () => {
    const { diagram, resources, skipped } = generateFromKubernetes(manifests, options)
    expect([resources, skipped]).toEqual([5, 1])
    expect(diagram.nodes.map((n) => [n.id, n.type, n.in])).toEqual([
      ['ns-shop-api', 'k8s.namespace', undefined],
      ['orders-svc', 'k8s.deployment', 'ns-shop-api'],
      ['orders-svc-service', 'k8s.service', 'ns-shop-api'],
      ['orders-route', 'k8s.route', 'ns-shop-api'],
      ['orders-cfg', 'k8s.configmap', 'ns-shop-api'],
    ])
    expect(diagram.nodes[1].sub).toBe('Deployment · ×3')
    expect(diagram.edges).toEqual([
      { from: 'orders-svc-service', to: 'orders-svc', kind: 'network' },
      { from: 'orders-route', to: 'orders-svc-service', kind: 'network' },
      { from: 'orders-svc', to: 'orders-cfg', kind: 'data' },
    ])
    expect(parseDiagram(serializeDiagram(diagram)).ok).toBe(true)
  })

  it('keeps hand-made changes when merging again', () => {
    const first = generateFromKubernetes(manifests, options).diagram
    const edited = {
      ...first,
      nodes: [...first.nodes.map((n) => (n.id === 'orders-svc' ? { ...n, x: 400, y: 80 } : n)), { id: 'note', type: 'app.api', label: 'A mano' }],
    }
    const again = generateFromKubernetes(manifests.replace('replicas: 3', 'replicas: 5'), options).diagram
    const { diagram, report } = mergeGenerated(edited, again)
    expect(report).toEqual({ added: 0, updated: 1 })
    expect(diagram.nodes.find((n) => n.id === 'orders-svc')).toMatchObject({ x: 400, y: 80, sub: 'Deployment · ×5' })
    expect(diagram.nodes.some((n) => n.id === 'note')).toBe(true)
  })
})

describe('generateFromCompose', () => {
  it('maps images to component types and depends_on to edges', () => {
    const compose = `services:
  api:
    image: shop/api:2
    depends_on: [db, cache]
  db:
    image: postgres:16
  cache:
    image: redis:7
`
    expect(isCompose(compose)).toBe(true)
    expect(isCompose(manifests)).toBe(false)
    const { diagram } = generateFromCompose(compose)
    expect(diagram.nodes.map((n) => n.type)).toEqual(['app.microservice', 'data.database', 'data.cache'])
    expect(diagram.edges).toEqual([
      { from: 'api', to: 'db', kind: 'data' },
      { from: 'api', to: 'cache', kind: 'data' },
    ])
  })
})
