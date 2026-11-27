import { isContainer } from './catalog.ts'
import { uniqueId } from './ops.ts'
import type { Diagram, DiagramEdge, DiagramNode } from './schema.ts'
import type { ManifestResult } from './manifests.ts'

/**
 * Terraform to diagram: reads the `resource` blocks of .tf files (HCL is not
 * fully parsed; blocks and references are enough for a diagram). VPCs and
 * subnets become containers and references between resources become edges.
 */

const TYPES: [RegExp, string][] = [
  [/^aws_vpc$|^google_compute_network$|^azurerm_virtual_network$/, 'cloud.vpc'],
  [/^aws_subnet$|^google_compute_subnetwork$|^azurerm_subnet$/, 'cloud.zone'],
  [/^aws_instance$|^aws_launch_template$|^aws_autoscaling_group$|^azurerm_(linux|windows)_virtual_machine$|^google_compute_instance$/, 'app.vm'],
  [/^aws_db_instance$|^aws_rds_cluster$|^google_sql_database_instance$|^azurerm_(postgresql|mysql|mssql)_/, 'data.database'],
  [/^aws_dynamodb_table$|^azurerm_cosmosdb_account$|^google_firestore_/, 'data.docdb'],
  [/^aws_elasticache_|^google_redis_instance$|^azurerm_redis_cache$/, 'data.cache'],
  [/^aws_s3_bucket$|^google_storage_bucket$|^azurerm_storage_account$/, 'data.bucket'],
  [/^aws_lb$|^aws_alb$|^aws_elb$|^google_compute_(backend_service|forwarding_rule)$|^azurerm_lb$|^azurerm_application_gateway$/, 'net.lb'],
  [/^aws_api_gateway|^aws_apigatewayv2_api$|^google_api_gateway_|^azurerm_api_management$/, 'net.gateway'],
  [/^aws_cloudfront_distribution$|^google_compute_global_address$|^azurerm_cdn_/, 'net.cdn'],
  [/^aws_route53_zone$|^google_dns_managed_zone$|^azurerm_dns_zone$/, 'net.dns'],
  [/^aws_lambda_function$|^google_cloudfunctions2?_function$|^azurerm_(linux|windows)_function_app$/, 'app.function'],
  [/^aws_ecs_service$|^google_cloud_run_(v2_)?service$|^azurerm_container_app$/, 'app.microservice'],
  [/^aws_eks_cluster$|^google_container_cluster$|^azurerm_kubernetes_cluster$/, 'k8s.cluster'],
  [/^aws_sqs_queue$|^azurerm_servicebus_queue$|^google_cloud_tasks_queue$/, 'msg.queue'],
  [/^aws_sns_topic$|^google_pubsub_topic$|^azurerm_servicebus_topic$/, 'msg.topic'],
  [/^aws_kinesis_stream$|^aws_msk_cluster$|^azurerm_eventhub$/, 'msg.stream'],
  [/^aws_security_group$|^google_compute_firewall$|^azurerm_network_security_group$/, 'sec.firewall'],
  [/^aws_wafv2_web_acl$/, 'sec.waf'],
  [/^aws_iam_role$|^aws_cognito_user_pool$|^google_service_account$/, 'sec.identity'],
  [/^aws_kms_key$|^google_kms_crypto_key$|^azurerm_key_vault$/, 'sec.kms'],
  [/^aws_cloudwatch_log_group$/, 'ops.logs'],
  [/^aws_cloudwatch_metric_alarm$/, 'ops.alerts'],
]

interface Block {
  type: string
  name: string
  body: string
}

/** `resource "type" "name" { ... }` blocks, with their bodies (braces matched, strings skipped). */
function resourceBlocks(source: string): Block[] {
  const text = source.replace(/#[^\n]*|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')
  const blocks: Block[] = []
  const head = /resource\s+"([\w-]+)"\s+"([\w-]+)"\s*\{/g
  for (let m = head.exec(text); m; m = head.exec(text)) {
    let depth = 1
    let i = head.lastIndex
    let inString = false
    for (; i < text.length && depth > 0; i++) {
      const c = text[i]
      if (c === '"' && text[i - 1] !== '\\') inString = !inString
      else if (!inString && c === '{') depth++
      else if (!inString && c === '}') depth--
    }
    blocks.push({ type: m[1], name: m[2], body: text.slice(head.lastIndex, i - 1) })
    head.lastIndex = i
  }
  return blocks
}

const typeOf = (type: string) => TYPES.find(([re]) => re.test(type))?.[1]

export function generateFromTerraform(source: string): ManifestResult {
  const blocks = resourceBlocks(source)
  let diagram: Diagram = { draw: 1, nodes: [], edges: [] }
  const ids = new Map<string, string>()
  let skipped = 0
  for (const b of blocks) {
    const type = typeOf(b.type)
    if (!type) {
      skipped++
      continue
    }
    const id = uniqueId(diagram, b.name === 'this' || b.name === 'main' ? `${b.type.replace(/^(aws|google|azurerm)_/, '')}` : b.name)
    ids.set(`${b.type}.${b.name}`, id)
    const label = /name\s*=\s*"([^"$]+)"/.exec(b.body)?.[1] ?? b.name
    const node: DiagramNode = { id, type, label, sub: b.type }
    diagram = { ...diagram, nodes: [...diagram.nodes, node] }
  }

  // Nesting: subnets go in their network, and resources in the subnet (or network) they name.
  const containerOf = (b: Block) => {
    for (const attr of ['subnet_id', 'subnet_ids', 'subnets', 'vpc_id', 'network', 'virtual_network_name']) {
      const value = new RegExp(`\\b${attr}\\s*=\\s*([^\\n]+)`).exec(b.body)?.[1]
      const ref = value && /([a-z][\w]*\.[\w-]+)\.\w+/.exec(value)?.[1]
      const id = ref ? ids.get(ref) : undefined
      if (id && isContainer(diagram.nodes.find((n) => n.id === id)!.type)) return { id, ref }
    }
    return undefined
  }
  const edges: DiagramEdge[] = []
  for (const b of blocks) {
    const self = ids.get(`${b.type}.${b.name}`)
    if (!self) continue
    const parent = containerOf(b)
    if (parent) diagram = { ...diagram, nodes: diagram.nodes.map((n) => (n.id === self ? { ...n, in: parent.id } : n)) }
    // Any other reference to a known resource is a connection.
    for (const m of b.body.matchAll(/\b([a-z][\w]*\.[\w-]+)\.[\w[\]*.]+/g)) {
      const target = ids.get(m[1])
      if (!target || target === self || m[1] === parent?.ref) continue
      const targetType = diagram.nodes.find((n) => n.id === target)!.type
      if (isContainer(targetType)) continue
      const kind: DiagramEdge['kind'] = targetType.startsWith('sec.') ? 'security' : targetType.startsWith('data.') ? 'data' : targetType.startsWith('msg.') ? 'event' : 'sync'
      if (!edges.some((e) => e.from === self && e.to === target)) edges.push({ from: self, to: target, kind })
    }
  }
  return { diagram: { ...diagram, edges }, resources: blocks.length, skipped }
}

/** True when the text looks like Terraform. */
export function isTerraform(source: string): boolean {
  return /^\s*resource\s+"[\w-]+"\s+"[\w-]+"/m.test(source)
}
