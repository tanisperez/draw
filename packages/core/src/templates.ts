/**
 * Starting points from the "Galería de plantillas" board. Positions are left
 * out on purpose: the editor arranges each one with the autolayout when it opens.
 */
export interface Template {
  id: string
  name: string
  description: string
  source: string
}

export const templates: Template[] = [
  {
    id: 'openshift',
    name: 'Cluster OpenShift',
    description: 'cluster, namespace, route, service y pods',
    source: `pianta: 1
title: cluster-openshift
nodes:
  - id: prod
    type: k8s.cluster
    label: OpenShift · prod
  - id: shop-api
    type: k8s.namespace
    label: shop-api
    in: prod
  - id: route
    type: k8s.route
    label: Route
    sub: orders.example.com
    in: shop-api
  - id: service
    type: k8s.service
    label: Service
    sub: orders-svc
    in: shop-api
  - id: pod-1
    type: k8s.pod
    label: pod
    sub: orders-1
    in: shop-api
  - id: pod-2
    type: k8s.pod
    label: pod
    sub: orders-2
    in: shop-api
  - id: pod-3
    type: k8s.pod
    label: pod
    sub: orders-3
    in: shop-api
edges:
  - from: route
    to: service
    kind: network
  - from: service
    to: pod-1
    kind: network
  - from: service
    to: pod-2
    kind: network
  - from: service
    to: pod-3
    kind: network
`,
  },
  {
    id: 'microservices',
    name: 'Microservicios y gateway',
    description: 'entrada única, servicios y base de datos',
    source: `pianta: 1
title: microservicios
nodes:
  - id: cliente
    type: people.user
    label: Cliente
    sub: web · móvil
  - id: gateway
    type: net.gateway
    label: Gateway
    sub: OIDC · límites
  - id: pedidos
    type: app.microservice
    label: Pedidos
  - id: pagos
    type: app.microservice
    label: Pagos
  - id: envios
    type: app.microservice
    label: Envíos
  - id: db
    type: data.database
    label: DB
    sub: PostgreSQL
edges:
  - from: cliente
    to: gateway
    kind: sync
    label: HTTPS
  - from: gateway
    to: pedidos
    kind: sync
  - from: gateway
    to: pagos
    kind: sync
  - from: gateway
    to: envios
    kind: sync
  - from: pedidos
    to: db
    kind: data
    both: true
  - from: pagos
    to: db
    kind: data
    both: true
  - from: envios
    to: db
    kind: data
    both: true
`,
  },
  {
    id: 'cicd',
    name: 'Pipeline CI/CD',
    description: 'del commit al despliegue, con tests y escaneo',
    source: `pianta: 1
title: pipeline-ci-cd
nodes:
  - id: git
    type: ops.repo
    label: Git
  - id: pipeline
    type: ops.pipeline
    label: Pipeline
  - id: build
    type: app.worker
    label: Build
  - id: tests
    type: ops.alerts
    label: Tests
  - id: escaneo
    type: sec.policy
    label: Escaneo
  - id: registro
    type: data.bucket
    label: Registro
    sub: imágenes
  - id: deploy
    type: k8s.deployment
    label: Deploy
edges:
  - from: git
    to: pipeline
    kind: event
    style: dashed
    label: push
  - from: pipeline
    to: build
    kind: sync
  - from: build
    to: tests
    kind: sync
  - from: build
    to: escaneo
    kind: security
  - from: tests
    to: registro
    kind: data
  - from: escaneo
    to: registro
    kind: data
  - from: registro
    to: deploy
    kind: sync
`,
  },
  {
    id: 'events',
    name: 'Arquitectura de eventos',
    description: 'productores, topic y consumidores',
    source: `pianta: 1
title: arquitectura-de-eventos
nodes:
  - id: pedidos
    type: app.microservice
    label: Pedidos
  - id: pagos
    type: app.microservice
    label: Pagos
  - id: topic
    type: msg.topic
    label: pedido.creado
  - id: envios
    type: app.microservice
    label: Envíos
  - id: facturacion
    type: app.microservice
    label: Facturación
  - id: analitica
    type: data.warehouse
    label: Analítica
  - id: webhook
    type: msg.webhook
    label: Webhook
edges:
  - from: pedidos
    to: topic
    kind: event
    style: dashed
    anim: flow
  - from: pagos
    to: topic
    kind: event
    style: dashed
  - from: topic
    to: envios
    kind: event
    style: dashed
  - from: topic
    to: facturacion
    kind: event
    style: dashed
  - from: topic
    to: analitica
    kind: event
    style: dashed
  - from: topic
    to: webhook
    kind: event
    style: dashed
`,
  },
  {
    id: 'multicloud',
    name: 'Multi-cloud y VPC',
    description: 'nube y on-premise unidos por VPN',
    source: `pianta: 1
title: multi-cloud
nodes:
  - id: aws
    type: cloud.region
    label: AWS · eu-west-1
  - id: vpc-prod
    type: cloud.vpc
    label: vpc-prod
    in: aws
  - id: alb
    type: net.lb
    label: ALB
    in: vpc-prod
  - id: ec2
    type: app.vm
    label: EC2
    in: vpc-prod
  - id: rds
    type: data.database
    label: RDS
    in: vpc-prod
  - id: onprem
    type: group
    label: On-premise
  - id: router
    type: net.router
    label: Router
    in: onprem
  - id: servidores
    type: app.server
    label: Servidores
    in: onprem
  - id: oracle
    type: data.database
    label: Oracle
    in: onprem
  - id: vpn
    type: net.vpn
    label: VPN
edges:
  - from: alb
    to: ec2
    kind: network
  - from: ec2
    to: rds
    kind: data
    both: true
  - from: ec2
    to: vpn
    kind: security
    both: true
    label: IPsec
  - from: vpn
    to: router
    kind: security
    both: true
  - from: router
    to: servidores
    kind: network
  - from: servidores
    to: oracle
    kind: data
    both: true
`,
  },
  {
    id: 'data',
    name: 'Plataforma de datos',
    description: 'fuentes, streaming, ETL y analítica',
    source: `pianta: 1
title: plataforma-de-datos
nodes:
  - id: apis
    type: app.api
    label: APIs
  - id: mongo
    type: data.docdb
    label: Mongo
  - id: ficheros
    type: data.files
    label: Ficheros
  - id: kafka
    type: msg.stream
    label: Kafka
  - id: etl
    type: app.worker
    label: ETL
  - id: warehouse
    type: data.warehouse
    label: Warehouse
  - id: dashboards
    type: ops.dashboard
    label: Dashboards
edges:
  - from: apis
    to: kafka
    kind: event
    style: dashed
  - from: mongo
    to: kafka
    kind: event
    style: dashed
    label: CDC
  - from: ficheros
    to: etl
    kind: data
  - from: kafka
    to: etl
    kind: event
    anim: flow
  - from: etl
    to: warehouse
    kind: data
  - from: warehouse
    to: dashboards
    kind: data
`,
  },
]
