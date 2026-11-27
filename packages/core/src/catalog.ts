/**
 * Minimal component catalog. The full library (icons and shapes per type)
 * comes from the Formas and Iconos boards of the design and lands later.
 */
export interface ComponentInfo {
  id: string
  name: string
  category: string
  container?: boolean
  /** Icon path in a 24x24 box, drawn with a stroke. */
  icon: string
}

export const catalog: ComponentInfo[] = [
  { id: 'k8s.namespace', name: 'Namespace', category: 'Kubernetes y OpenShift', container: true, icon: 'M9 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H9 M15 5h2.5A1.5 1.5 0 0 1 19 6.5v11a1.5 1.5 0 0 1-1.5 1.5H15' },
  { id: 'app.microservice', name: 'Microservicio', category: 'Aplicaciones', icon: 'M12 3.5l7.5 4.2v8.6L12 20.5l-7.5-4.2V7.7z M12 12l7.5-4.3 M12 12v8.5 M12 12L4.5 7.7' },
  { id: 'data.postgres', name: 'PostgreSQL', category: 'Datos', icon: 'M5 6.5c0-1.7 3.1-3 7-3s7 1.3 7 3v11c0 1.7-3.1 3-7 3s-7-1.3-7-3z M5 6.5c0 1.7 3.1 3 7 3s7-1.3 7-3 M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3' },
  { id: 'net.gateway', name: 'API Gateway', category: 'Red y bordes', icon: 'M4 12h16 M14 6l6 6-6 6 M4 6v12' },
  { id: 'msg.kafka', name: 'Kafka', category: 'Mensajería y eventos', icon: 'M8 7.5a2 2 0 1 0 0-.01 M8 16.5a2 2 0 1 0 0-.01 M16 12a2 2 0 1 0 0-.01 M10 8l4 3 M10 16l4-3' },
]

const byId = new Map(catalog.map((c) => [c.id, c]))

export function componentInfo(type: string): ComponentInfo {
  return byId.get(type) ?? { id: type, name: type, category: 'Otros', icon: 'M5 5h14v14H5z' }
}

export const NODE_SIZE = { w: 192, h: 64 }
export const CONTAINER_SIZE = { w: 480, h: 340 }

export function isContainer(type: string): boolean {
  return componentInfo(type).container === true
}
