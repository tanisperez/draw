import { describe, expect, it } from 'vitest'
import { generateFromTerraform, isTerraform, parseDiagram, serializeDiagram } from './index.ts'

const tf = `
# Network
resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
  tags = { Name = "vpc-prod" }
}

resource "aws_subnet" "private" {
  vpc_id     = aws_vpc.main.id
  cidr_block = "10.0.1.0/24"
}

resource "aws_security_group" "app" {
  name   = "app-sg"
  vpc_id = aws_vpc.main.id
}

resource "aws_lb" "web" {
  name            = "web-alb"
  subnets         = [aws_subnet.private.id]
  security_groups = [aws_security_group.app.id]
}

resource "aws_instance" "app" {
  ami                    = "ami-123"
  subnet_id              = aws_subnet.private.id
  vpc_security_group_ids = [aws_security_group.app.id]
  user_data              = "DB=\${aws_db_instance.db.address}"
}

resource "aws_db_instance" "db" {
  identifier = "orders"
  name       = "orders"
}

resource "aws_route_table" "rt" {
  vpc_id = aws_vpc.main.id
}
`

describe('generateFromTerraform', () => {
  it('maps resources, nesting and references', () => {
    expect(isTerraform(tf)).toBe(true)
    const { diagram, resources, skipped } = generateFromTerraform(tf)
    expect([resources, skipped]).toEqual([7, 1])
    expect(diagram.nodes.map((n) => [n.id, n.type, n.in])).toEqual([
      ['vpc', 'cloud.vpc', undefined],
      ['private', 'cloud.zone', 'vpc'],
      ['app', 'sec.firewall', 'vpc'],
      ['web', 'net.lb', 'private'],
      ['app-2', 'app.vm', 'private'],
      ['db', 'data.database', undefined],
    ])
    expect(diagram.nodes.find((n) => n.id === 'web')?.label).toBe('web-alb')
    expect(diagram.edges).toEqual([
      { from: 'web', to: 'app', kind: 'security' },
      { from: 'app-2', to: 'app', kind: 'security' },
      { from: 'app-2', to: 'db', kind: 'data' },
    ])
    expect(parseDiagram(serializeDiagram(diagram)).ok).toBe(true)
  })
})
