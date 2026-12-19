import { EpTypes } from '@/types/endpoints'

// One endpoint read out of an imported config, before it is saved. `notes`
// names what the import left out or could not carry over, so the operator
// sees it before saving rather than finding out from a tunnel that will not
// come up.
export interface ImportedEndpoint {
  endpoint: Record<string, unknown>
  notes: string[]
}

export type ImportFormat = 'wireguard' | 'openvpn' | 'json'

// detectFormat tells the three accepted shapes apart by content, so a pasted
// config needs no format picked first: a wg-quick file has an [Interface]
// section, sing-box JSON starts with a brace or a bracket, and anything else
// is read as an .ovpn. The [Interface] test comes first, since that line
// starts with a bracket too.
export function detectFormat(text: string): ImportFormat {
  if (/^\s*\[Interface\]\s*$/im.test(text)) return 'wireguard'
  const trimmed = text.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json'
  return 'openvpn'
}

export function parseEndpoints(text: string): ImportedEndpoint[] {
  switch (detectFormat(text)) {
    case 'json': return parseSingBoxJson(text)
    case 'wireguard': return [parseWireGuard(text)]
    default: return [parseOpenVpn(text)]
  }
}

// ---------------------------------------------------------------- sing-box

// Takes a single endpoint, a list of them, or a whole config with an
// `endpoints` array. Only types the panel has a form for are kept.
function parseSingBoxJson(text: string): ImportedEndpoint[] {
  const parsed: unknown = JSON.parse(text)
  let list: unknown[]
  if (Array.isArray(parsed)) list = parsed
  else if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { endpoints?: unknown[] }).endpoints)) {
    list = (parsed as { endpoints: unknown[] }).endpoints
  } else list = [parsed]

  const known = Object.values(EpTypes)
  const result: ImportedEndpoint[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const endpoint = { ...(item as Record<string, unknown>) }
    if (typeof endpoint.type !== 'string' || !known.includes(endpoint.type)) {
      throw new Error('unsupported endpoint type: ' + String(endpoint.type))
    }
    // The ids belong to the panel the config came from.
    delete endpoint.id
    const notes: string[] = []
    if (endpoint.type == EpTypes.Wireguard && !endpoint.ext) endpoint.ext = { keys: [] }
    if (endpoint.type == EpTypes.Warp) {
      throw new Error('warp endpoints are registered by the panel itself: add one from the endpoint form')
    }
    result.push({ endpoint, notes })
  }
  if (result.length == 0) throw new Error('no endpoint found')
  return result
}

// ---------------------------------------------------------------- WireGuard

// wg-quick keys are case-insensitive; the value is everything after the
// first `=`, which keeps the padding of a base64 key intact.
function iniSections(text: string): { name: string, values: Record<string, string> }[] {
  const sections: { name: string, values: Record<string, string> }[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[#;].*$/, '').trim()
    if (line.length == 0) continue
    const header = line.match(/^\[(.+)\]$/)
    if (header) {
      sections.push({ name: header[1].trim().toLowerCase(), values: {} })
      continue
    }
    const eq = line.indexOf('=')
    if (eq < 0 || sections.length == 0) continue
    sections[sections.length - 1].values[line.slice(0, eq).trim().toLowerCase()] = line.slice(eq + 1).trim()
  }
  return sections
}

const list = (v: string | undefined): string[] => (v ?? '').split(',').map(s => s.trim()).filter(s => s.length > 0)

// sing-box takes prefixes; wg-quick also accepts a bare address.
function asPrefix(address: string): string {
  if (address.includes('/')) return address
  return address + (address.includes(':') ? '/128' : '/32')
}

// host:port, with an IPv6 host in brackets.
function splitHostPort(value: string): { host: string, port: number } {
  const bracketed = value.match(/^\[(.+)\]:(\d+)$/)
  if (bracketed) return { host: bracketed[1], port: Number(bracketed[2]) }
  const colon = value.lastIndexOf(':')
  if (colon < 0) return { host: value, port: 0 }
  return { host: value.slice(0, colon), port: Number(value.slice(colon + 1)) }
}

function parseWireGuard(text: string): ImportedEndpoint {
  const sections = iniSections(text)
  const iface = sections.find(s => s.name == 'interface')?.values
  if (!iface?.privatekey) throw new Error('[Interface] has no PrivateKey')
  const notes: string[] = []

  const peers = sections.filter(s => s.name == 'peer').map((s, i) => {
    const v = s.values
    if (!v.publickey) throw new Error(`[Peer] ${i + 1} has no PublicKey`)
    if (!v.endpoint) notes.push(`[Peer] ${i + 1} has no Endpoint`)
    const { host, port } = splitHostPort(v.endpoint ?? '')
    const peer: Record<string, unknown> = {
      address: host,
      port: port,
      public_key: v.publickey,
      allowed_ips: list(v.allowedips).length > 0 ? list(v.allowedips) : ['0.0.0.0/0', '::/0'],
    }
    if (v.presharedkey) peer.pre_shared_key = v.presharedkey
    if (v.persistentkeepalive && Number(v.persistentkeepalive) > 0) {
      peer.persistent_keepalive_interval = Number(v.persistentkeepalive)
    }
    return peer
  })
  if (peers.length == 0) throw new Error('no [Peer] section')

  const endpoint: Record<string, unknown> = {
    type: EpTypes.Wireguard,
    address: list(iface.address).map(asPrefix),
    private_key: iface.privatekey,
    listen_port: iface.listenport ? Number(iface.listenport) : 0,
    peers,
    // The public key is filled in from the private one when the import is
    // saved; there are no peer keypairs of the panel's own to keep.
    ext: { keys: [] },
  }
  if (iface.mtu) endpoint.mtu = Number(iface.mtu)
  // DNS and the wg-quick hooks act on the client machine; an endpoint
  // resolves through sing-box's own DNS instead.
  const ignored = Object.keys(iface).filter(k => !['privatekey', 'address', 'listenport', 'mtu'].includes(k))
  if (ignored.length > 0) notes.push('ignored: ' + ignored.join(', '))
  return { endpoint, notes }
}

// ---------------------------------------------------------------- OpenVPN

// A directive line split the way OpenVPN does: on whitespace, with double
// quotes grouping words.
function words(line: string): string[] {
  const out: string[] = []
  const re = /"([^"]*)"|(\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(line)) !== null) out.push(m[1] ?? m[2])
  return out
}

// What OpenVPN accepts after `proto` or on a `remote` line, in the names
// sing-box uses. The -client/-server suffixes only matter to OpenVPN itself.
function network(proto: string | undefined): string | undefined {
  if (!proto) return undefined
  const p = proto.toLowerCase().replace(/-(client|server)$/, '')
  return ['udp', 'udp4', 'udp6', 'tcp', 'tcp4', 'tcp6'].includes(p) ? p : undefined
}

// Directives that only steer the OpenVPN process or the client machine: an
// endpoint has its own routing, DNS and lifecycle, so they are dropped
// without a note.
const silentlyIgnored = new Set([
  'client', 'tls-client', 'pull', 'nobind', 'persist-key', 'persist-tun', 'persist-remote-ip',
  'resolv-retry', 'verb', 'mute', 'mute-replay-warnings', 'auth-nocache', 'float', 'setenv',
  'script-security', 'up', 'down', 'route-up', 'block-outside-dns', 'dhcp-option', 'dns',
  'redirect-gateway', 'route', 'route-ipv6', 'route-delay', 'route-method', 'register-dns',
  'connect-retry', 'connect-retry-max', 'server-poll-timeout', 'sndbuf', 'rcvbuf',
  'push-peer-info', 'ignore-unknown-option', 'setenv-safe', 'key-direction', 'dev',
  'dev-type', 'proto', 'port', 'rport', 'remote', 'auth-retry', 'tls-timeout', 'hand-window',
])

const inlineBlocks = ['ca', 'cert', 'key', 'tls-auth', 'tls-crypt', 'tls-crypt-v2', 'secret', 'auth-user-pass']

function parseOpenVpn(text: string): ImportedEndpoint {
  const blocks: Record<string, string[]> = {}
  const directives: string[][] = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    const open = line.match(/^<([a-z0-9-]+)>$/i)
    if (open) {
      const name = open[1].toLowerCase()
      const body: string[] = []
      for (i++; i < lines.length && lines[i].trim().toLowerCase() != `</${name}>`; i++) {
        if (lines[i].trim().length > 0) body.push(lines[i].trim())
      }
      blocks[name] = body
      continue
    }
    if (line.length == 0 || line.startsWith('#') || line.startsWith(';')) continue
    directives.push(words(line))
  }

  const notes: string[] = []
  const first = (name: string) => directives.find(d => d[0].toLowerCase() == name)
  const ep: Record<string, unknown> = { type: EpTypes.OpenVPNClient }
  const tls: Record<string, unknown> = {}

  const dev = first('dev')?.[1] ?? ''
  if (dev.startsWith('tap') || first('dev-type')?.[1] == 'tap') {
    throw new Error('tap devices are not supported, only tun')
  }

  // Servers: the first remote is the one used. Its own port and protocol
  // win over the file-wide `port` and `proto`, as in OpenVPN.
  const remotes = directives.filter(d => d[0].toLowerCase() == 'remote')
  if (remotes.length == 0) throw new Error('no remote')
  const defaultPort = Number(first('rport')?.[1] ?? first('port')?.[1] ?? 1194)
  const remote = remotes[0]
  ep.server = remote[1]
  ep.server_port = remote[2] ? Number(remote[2]) : defaultPort
  ep.network = network(remote[3]) ?? network(first('proto')?.[1]) ?? 'udp'
  if (remotes.length > 1) notes.push(`${remotes.length - 1} more remote(s) ignored, only ${remote[1]} is used`)

  // Mode: a shared secret means a static-key tunnel, with no TLS session.
  const secret = first('secret')
  const staticKey = blocks.secret ?? (secret ? [] : undefined)
  const keyDirection = first('key-direction')?.[1] ?? secret?.[2]
  const direction = keyDirection == '0' ? 'server' : keyDirection == '1' ? 'client' : undefined
  if (staticKey) {
    ep.mode = 'static_key'
    if (blocks.secret) ep.static_key = blocks.secret
    else {
      ep.static_key_path = secret![1]
      notes.push(`secret is the file ${secret![1]}: it has to exist at that path on the server`)
    }
    if (direction) ep.key_direction = direction
    const ifconfig = first('ifconfig')
    if (ifconfig) {
      ep.address = [asPrefix(ifconfig[1])]
      ep.peer_address = ifconfig[2]
    }
    const cipher = first('cipher')?.[1]
    ep.cipher = cipher ?? 'BF-CBC'
  } else {
    ep.mode = 'tls'
    const cipher = first('cipher')?.[1]
    const dataCiphers = first('data-ciphers')?.[1] ?? first('ncp-ciphers')?.[1]
    if (dataCiphers) ep.data_ciphers = dataCiphers.split(':')
    // In TLS mode `cipher` is what a server too old to negotiate gets.
    const fallback = first('data-ciphers-fallback')?.[1] ?? cipher
    if (fallback) ep.data_ciphers_fallback = fallback
  }

  const auth = first('auth')?.[1]
  if (auth) ep.auth = auth
  const mtu = first('tun-mtu')?.[1]
  if (mtu) ep.mtu = Number(mtu)

  // Credentials: inline, or a file this panel cannot read.
  const authUserPass = first('auth-user-pass')
  if (blocks['auth-user-pass']) {
    ep.username = blocks['auth-user-pass'][0] ?? ''
    ep.password = blocks['auth-user-pass'][1] ?? ''
  } else if (authUserPass) {
    ep.username = ''
    ep.password = ''
    notes.push('auth-user-pass asks for a username and password: fill them in on the endpoint')
  }

  const compress = first('compress')
  if (compress) ep.compression = compress[1] ?? 'stub'
  const compLzo = first('comp-lzo')
  if (compLzo) ep.compression_lzo = compLzo[1] ?? 'adaptive'
  const allowCompression = first('allow-compression')?.[1]
  if (allowCompression) ep.allow_compression = allowCompression
  if (first('route-nopull')) ep.route_no_pull = true
  if (first('remote-random')) ep.remote_random = true

  // TLS material: each of these may be inline or a path on disk.
  const material = (block: string, inlineField: string, pathField: string) => {
    if (blocks[block]) tls[inlineField] = blocks[block]
    else {
      const d = first(block)
      if (d?.[1] && d[1] != '[inline]') {
        tls[pathField] = d[1]
        notes.push(`${block} is the file ${d[1]}: it has to exist at that path on the server`)
      }
    }
  }
  if (!staticKey) {
    material('ca', 'certificate', 'certificate_path')
    material('cert', 'client_certificate', 'client_certificate_path')
    material('key', 'client_key', 'client_key_path')

    for (const [block, type] of [['tls-auth', 'tls_auth'], ['tls-crypt', 'tls_crypt'], ['tls-crypt-v2', 'tls_crypt_v2']]) {
      const d = first(block)
      if (!blocks[block] && !d) continue
      const wrap: Record<string, unknown> = { type }
      if (blocks[block]) wrap.key = blocks[block]
      else {
        wrap.key_path = d![1]
        notes.push(`${block} is the file ${d![1]}: it has to exist at that path on the server`)
      }
      // tls-auth takes its direction from key-direction or its second word.
      const dir = type == 'tls_auth' ? (first('key-direction')?.[1] ?? d?.[2]) : undefined
      if (dir == '0') wrap.direction = 'server'
      if (dir == '1') wrap.direction = 'client'
      tls.control_wrap = wrap
      break
    }

    const x509 = first('verify-x509-name')
    if (x509) {
      tls.server_name = x509[1]
      if (x509[2]) tls.server_name_type = x509[2]
    }
    // OpenVPN checks the usage of the server certificate only when the file
    // asks; sing-box checks it as remote-cert-tls server unless told
    // otherwise. A file that never asked keeps working the way it did.
    const remoteCert = first('remote-cert-tls')?.[1]
    const remoteEku = first('remote-cert-eku')?.[1]
    const remoteKu = first('remote-cert-ku')?.slice(1)
    const nsCertType = first('ns-cert-type')?.[1]
    if (remoteCert) tls.remote_certificate_tls = remoteCert
    else if (remoteEku) tls.remote_certificate_eku = remoteEku
    else tls.remote_certificate_tls = 'none'
    if (remoteKu?.length) tls.remote_certificate_ku = remoteKu
    if (nsCertType) tls.ns_certificate_type = nsCertType
    const fingerprint = blocks['peer-fingerprint'] ?? (first('peer-fingerprint') ? [first('peer-fingerprint')![1]] : undefined)
    // sing-box wants 64 lowercase hex digits; OpenVPN writes them in pairs.
    if (fingerprint) tls.peer_fingerprint = fingerprint.map(f => f.replace(/:/g, '').toLowerCase())
    const versionMin = first('tls-version-min')?.[1]
    if (versionMin) tls.version_min = versionMin
    const versionMax = first('tls-version-max')?.[1]
    if (versionMax) tls.version_max = versionMax
    const profile = first('tls-cert-profile')?.[1]
    if (profile) tls.certificate_profile = profile

    if (!tls.certificate && !tls.certificate_path && !tls.peer_fingerprint) {
      notes.push('no ca or peer-fingerprint: the server certificate cannot be checked')
    }
    ep.tls = tls
  }

  const handled = new Set([...silentlyIgnored, ...inlineBlocks, 'cipher', 'data-ciphers', 'ncp-ciphers',
    'data-ciphers-fallback', 'auth', 'tun-mtu', 'compress', 'comp-lzo', 'allow-compression',
    'route-nopull', 'remote-random', 'verify-x509-name', 'remote-cert-tls', 'remote-cert-eku',
    'remote-cert-ku', 'ns-cert-type', 'peer-fingerprint',
    'tls-version-min', 'tls-version-max', 'tls-cert-profile', 'ifconfig'])
  const ignored = [...new Set(directives.map(d => d[0].toLowerCase()).filter(d => !handled.has(d)))]
  if (ignored.length > 0) notes.push('ignored: ' + ignored.join(', '))
  const unknownBlocks = Object.keys(blocks).filter(b => !inlineBlocks.includes(b) && b != 'peer-fingerprint')
  if (unknownBlocks.length > 0) notes.push('ignored blocks: ' + unknownBlocks.join(', '))

  return { endpoint: ep, notes }
}


// uniqueTag turns a file name or a type into a tag no endpoint or outbound
// has yet: the core keeps both in one namespace.
export function uniqueTag(base: string, taken: Set<string>): string {
  const clean = base.replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'endpoint'
  let tag = clean
  for (let n = 2; taken.has(tag); n++) tag = `${clean}-${n}`
  taken.add(tag)
  return tag
}
