import { describe, it, expect } from 'vitest'
import { detectFormat, parseEndpoints, uniqueTag } from './endpointImport'

const wg = `[Interface]
PrivateKey = yAnz5TF+lXXJte14tji3zlMNq+hd2rYUIgJBgB3fBmk=
Address = 10.0.0.2/32, fd00::2
DNS = 1.1.1.1
MTU = 1380

[Peer]
PublicKey = xTIBA5rboUvnH4htodjb6e697QjLERt1NAB4mZqp8Dg=
PresharedKey = /UwcSPg38hW/D9Y3tcS1FOV0K1wuURMbS0sesJEP5ak=
AllowedIPs = 0.0.0.0/0, ::/0
Endpoint = [2001:db8::1]:51820
PersistentKeepalive = 25
`

const ovpn = `client
dev tun
proto tcp-client
remote vpn.example.com 443
remote backup.example.com 1194 udp
resolv-retry infinite
nobind
cipher AES-256-CBC
data-ciphers AES-256-GCM:CHACHA20-POLY1305
auth SHA256
remote-cert-tls server
verify-x509-name server.example name
auth-user-pass
key-direction 1
something-new 1
<auth-user-pass>
bob
hunter2
</auth-user-pass>
<ca>
-----BEGIN CERTIFICATE-----
MIIB
-----END CERTIFICATE-----
</ca>
<tls-auth>
-----BEGIN OpenVPN Static key V1-----
abcd
-----END OpenVPN Static key V1-----
</tls-auth>
`

describe('detectFormat', () => {
  it('tells the formats apart by content', () => {
    expect(detectFormat(wg)).toBe('wireguard')
    expect(detectFormat(ovpn)).toBe('openvpn')
    expect(detectFormat('  {"type":"openconnect"}')).toBe('json')
    expect(detectFormat('[{"type":"openconnect"}]')).toBe('json')
  })
})

describe('WireGuard', () => {
  it('turns a wg-quick file into a wireguard endpoint with the server as its peer', () => {
    const [{ endpoint, notes }] = parseEndpoints(wg)
    expect(endpoint).toMatchObject({
      type: 'wireguard',
      address: ['10.0.0.2/32', 'fd00::2/128'],
      private_key: 'yAnz5TF+lXXJte14tji3zlMNq+hd2rYUIgJBgB3fBmk=',
      listen_port: 0,
      mtu: 1380,
      peers: [{
        address: '2001:db8::1',
        port: 51820,
        public_key: 'xTIBA5rboUvnH4htodjb6e697QjLERt1NAB4mZqp8Dg=',
        pre_shared_key: '/UwcSPg38hW/D9Y3tcS1FOV0K1wuURMbS0sesJEP5ak=',
        allowed_ips: ['0.0.0.0/0', '::/0'],
        persistent_keepalive_interval: 25,
      }],
      ext: { keys: [] },
    })
    expect(notes).toEqual(['ignored: dns'])
  })

  it('refuses a file without a peer', () => {
    expect(() => parseEndpoints('[Interface]\nPrivateKey = k\n')).toThrow('no [Peer]')
  })
})

describe('OpenVPN', () => {
  it('maps an .ovpn onto an openvpn-client endpoint', () => {
    const [{ endpoint, notes }] = parseEndpoints(ovpn)
    expect(endpoint).toMatchObject({
      type: 'openvpn-client',
      mode: 'tls',
      server: 'vpn.example.com',
      server_port: 443,
      network: 'tcp',
      data_ciphers: ['AES-256-GCM', 'CHACHA20-POLY1305'],
      data_ciphers_fallback: 'AES-256-CBC',
      auth: 'SHA256',
      username: 'bob',
      password: 'hunter2',
      tls: {
        certificate: ['-----BEGIN CERTIFICATE-----', 'MIIB', '-----END CERTIFICATE-----'],
        server_name: 'server.example',
        server_name_type: 'name',
        remote_certificate_tls: 'server',
        control_wrap: {
          type: 'tls_auth',
          direction: 'client',
          key: ['-----BEGIN OpenVPN Static key V1-----', 'abcd', '-----END OpenVPN Static key V1-----'],
        },
      },
    })
    // sing-box refuses `cipher` in TLS mode
    expect(endpoint.cipher).toBeUndefined()
    expect(notes).toContain('1 more remote(s) ignored, only vpn.example.com is used')
    expect(notes).toContain('ignored: something-new')
  })

  it('leaves the certificate usage unchecked when the file never asked', () => {
    const [{ endpoint }] = parseEndpoints('remote h 1194\n<ca>\nx\n</ca>\n')
    expect(endpoint.tls).toMatchObject({ remote_certificate_tls: 'none' })
    const [{ endpoint: eku }] = parseEndpoints('remote h 1194\nremote-cert-eku "TLS Web Server Authentication"\n<ca>\nx\n</ca>\n')
    expect(eku.tls).toMatchObject({ remote_certificate_eku: 'TLS Web Server Authentication' })
    expect((eku.tls as Record<string, unknown>).remote_certificate_tls).toBeUndefined()
  })

  it('keeps file references as paths and says so', () => {
    const [{ endpoint, notes }] = parseEndpoints('remote h 1194\nca ca.crt\ntls-crypt ta.key\nauth-user-pass\n')
    expect(endpoint.tls).toMatchObject({ certificate_path: 'ca.crt', control_wrap: { type: 'tls_crypt', key_path: 'ta.key' } })
    expect(endpoint).toMatchObject({ username: '', password: '', network: 'udp', server_port: 1194 })
    expect(notes.some(n => n.startsWith('ca is the file ca.crt'))).toBe(true)
    expect(notes.some(n => n.startsWith('auth-user-pass asks'))).toBe(true)
  })

  it('reads a static-key tunnel', () => {
    const [{ endpoint }] = parseEndpoints('remote h 1194\ndev tun\nifconfig 10.8.0.2 10.8.0.1\ncipher AES-256-CBC\n<secret>\nkey\n</secret>\nkey-direction 1\n')
    expect(endpoint).toMatchObject({ mode: 'static_key', static_key: ['key'], key_direction: 'client', address: ['10.8.0.2/32'], peer_address: '10.8.0.1', cipher: 'AES-256-CBC' })
    expect(endpoint.tls).toBeUndefined()
  })

  it('refuses tap and a file with no remote', () => {
    expect(() => parseEndpoints('remote h\ndev tap\n')).toThrow('tap')
    expect(() => parseEndpoints('client\ndev tun\n')).toThrow('no remote')
  })
})

describe('sing-box JSON', () => {
  it('takes one endpoint, a list, or a config with endpoints', () => {
    expect(parseEndpoints('{"type":"openconnect","tag":"oc","server":"h","id":7}')[0].endpoint).toEqual({ type: 'openconnect', tag: 'oc', server: 'h' })
    expect(parseEndpoints('[{"type":"tailscale"},{"type":"openconnect","server":"h"}]')).toHaveLength(2)
    expect(parseEndpoints('{"log":{},"endpoints":[{"type":"wireguard","private_key":"k","peers":[]}]}')[0].endpoint.ext).toEqual({ keys: [] })
  })

  it('refuses types the panel has no form for, and warp', () => {
    expect(() => parseEndpoints('{"type":"vless"}')).toThrow('unsupported')
    expect(() => parseEndpoints('{"type":"warp"}')).toThrow('warp')
  })
})

describe('uniqueTag', () => {
  it('drops the extension and steps around taken tags', () => {
    const taken = new Set(['office', 'office-2'])
    expect(uniqueTag('office.ovpn', taken)).toBe('office-3')
    expect(uniqueTag('my vpn (1).conf', taken)).toBe('my-vpn-1')
  })
})
