/** Small diagram used as the starting document until files can be opened. */
export const sampleDiagram = `pianta: 1
title: pedidos-openshift
nodes:
  - id: shop-api
    type: k8s.namespace
    label: shop-api
    x: 280
    y: 40
    w: 480
    h: 340
  - id: gateway
    type: net.gateway
    label: API Gateway
    sub: OIDC
    x: 0
    y: 180
  - id: pedidos
    type: app.microservice
    label: Pedidos
    sub: orders-svc
    in: shop-api
    layer: red
    x: 40
    y: 56
  - id: pagos
    type: app.microservice
    label: Pagos
    sub: payments-svc
    in: shop-api
    layer: red
    x: 40
    y: 248
  - id: postgres
    type: data.database
    label: PostgreSQL
    sub: StatefulSet
    x: 880
    y: 80
  - id: kafka
    type: msg.stream
    label: Kafka
    sub: 3 brokers
    x: 880
    y: 280
edges:
  - from: gateway
    to: pedidos
    kind: sync
  - from: gateway
    to: pagos
    kind: sync
  - from: pedidos
    to: postgres
    kind: data
    both: true
    anim: packets
    label: SQL
  - from: pedidos
    to: kafka
    kind: event
    style: dashed
    label: pedido.creado
`
