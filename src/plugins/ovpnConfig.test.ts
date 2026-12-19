import { describe, it, expect } from 'vitest'
import { buildOvpnConfig, fitsInQrCode, QR_MAX_BYTES } from './ovpnConfig'

const user = { username: 'alice', password: 's3cret' }

const server = () => ({
  type: 'openvpn-server',
  tag: 'ovpn-1',
  listen: '::',
  listen_port: 1194,
  mode: 'tls',
  network: 'udp',
  address: ['10.8.0.1/24'],
  users: [user],
  tls: {
    certificate: ['-----BEGIN CERTIFICATE-----', 'MIIB', '-----END CERTIFICATE-----'],
    key: ['-----BEGIN PRIVATE KEY-----', 'MIIE', '-----END PRIVATE KEY-----'],
    verify_client_certificate: 'none',
  },
  ext: {} as Record<string, unknown>,
})

describe('buildOvpnConfig', () => {
  it('writes the remote, the user and the server certificate as the CA', () => {
    const conf = buildOvpnConfig(server(), user, 'panel.example')
    expect(conf).toContain('client\n')
    expect(conf).toContain('proto udp\n')
    expect(conf).toContain('remote panel.example 1194\n')
    expect(conf).toContain('<auth-user-pass>\nalice\ns3cret\n</auth-user-pass>')
    expect(conf).toContain('<ca>\n-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n</ca>')
    expect(conf).not.toContain('PRIVATE KEY')
    expect(conf).not.toContain('redirect-gateway')
    expect(conf).not.toContain('dhcp-option')
    expect(conf).not.toContain('client certificate')
  })

  it('takes the host, redirect-gateway and DNS from ext', () => {
    const ep = server()
    ep.ext = { server: 'vpn.example', redirect_gateway: true, dns: '1.1.1.1, 9.9.9.9' }
    ep.network = 'tcp'
    const conf = buildOvpnConfig(ep, user, 'panel.example')
    expect(conf).toContain('proto tcp-client\n')
    expect(conf).toContain('remote vpn.example 1194\n')
    expect(conf).toContain('redirect-gateway def1\n')
    expect(conf).toContain('dhcp-option DNS 1.1.1.1\ndhcp-option DNS 9.9.9.9\n')
  })

  it('redirects IPv6 too when the tunnel carries it', () => {
    const ep = server()
    ep.address = ['10.8.0.1/24', 'fd00::1/64']
    ep.ext = { redirect_gateway: true }
    expect(buildOvpnConfig(ep, user, 'h')).toContain('redirect-gateway def1 ipv6\n')
  })

  it('inlines a tls-crypt key without its comment lines', () => {
    const ep = server()
    Object.assign(ep.tls, { control_wrap: { type: 'tls_crypt', key: ['#', '# 2048 bit OpenVPN static key', '#', '-----BEGIN OpenVPN Static key V1-----', 'abcd', '-----END OpenVPN Static key V1-----'] } })
    const conf = buildOvpnConfig(ep, user, 'h')
    expect(conf).toContain('<tls-crypt>\n-----BEGIN OpenVPN Static key V1-----\nabcd\n-----END OpenVPN Static key V1-----\n</tls-crypt>')
    expect(conf).not.toContain('2048 bit')
  })

  it('gives a tls-auth client the opposite key direction', () => {
    const ep = server()
    Object.assign(ep.tls, { control_wrap: { type: 'tls_auth', direction: 'server', key: ['k'] } })
    const conf = buildOvpnConfig(ep, user, 'h')
    expect(conf).toContain('key-direction 1\n<tls-auth>\nk\n</tls-auth>')
  })

  it('says what is missing when the server only knows files', () => {
    const ep = server()
    ep.tls = { certificate_path: '/c.pem', key_path: '/k.pem', control_wrap: { type: 'tls_crypt', key_path: '/ta.key' } } as never
    const conf = buildOvpnConfig(ep, user, 'h')
    expect(conf).not.toContain('<ca>\n')
    expect(conf).toContain('# The server certificate is a file on the server')
    expect(conf).toContain('# The control channel key is a file on the server: add it in a <tls-crypt> block')
    // verify_client_certificate unset means the server requires one
    expect(conf).toContain('asks every client for a certificate')
  })
})

describe('fitsInQrCode', () => {
  it('counts bytes, not characters', () => {
    expect(fitsInQrCode('a'.repeat(QR_MAX_BYTES))).toBe(true)
    expect(fitsInQrCode('a'.repeat(QR_MAX_BYTES + 1))).toBe(false)
    expect(fitsInQrCode('ب'.repeat(QR_MAX_BYTES / 2 + 1))).toBe(false)
  })
})
