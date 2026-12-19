import { iMultiplex } from "./multiplex"
import { iTls } from "./tls"
import { Dial } from "./dial"
import { Transport } from "./transport"
import RandomUtil from "@/plugins/randomUtil"
import { QuicFields } from './httpClient'
import type { Hysteria2Realm } from './outbounds'

export const InTypes = {
  Direct: 'direct',
  Mixed: 'mixed',
  SOCKS: 'socks',
  HTTP: 'http',
  Shadowsocks: 'shadowsocks',
  Snell: 'snell',
  VMess: 'vmess',
  Trojan: 'trojan',
  Naive: 'naive',
  Hysteria: 'hysteria',
  ShadowTLS: 'shadowtls',
  TUIC: 'tuic',
  Hysteria2: 'hysteria2',
  VLESS: 'vless',
  AnyTls: 'anytls',
  Tun: 'tun',
  Redirect: 'redirect',
  TProxy: 'tproxy',
  Cloudflared: 'cloudflared',
}

type InType = typeof InTypes[keyof typeof InTypes]

export interface Addr {
  server: string
  server_port: number
  tls?: boolean
  insecure?: boolean
  server_name?: string
  remark?: string
}

export interface Listen {
  listen: string
  listen_port: number
  tcp_fast_open?: boolean
  tcp_multi_path?: boolean
  udp_fragment?: boolean
  udp_timeout?: string
  detour?: string
  disable_tcp_keep_alive?: boolean
  tcp_keep_alive?: string
  tcp_keep_alive_interval?: string
}

interface InboundBasics extends Listen {
  id: number
  type: InType
  tag: string
  // Absent means enabled; a disabled inbound is kept but not run
  enable?: boolean
  tls_id: number
  addrs?: Addr[]
  // The outbound block a client link is built from, shaped by protocol.
  out_json?: Record<string, unknown>
}

interface ShadowTLSHandShake extends Dial {
  server: string
  server_port: number
}

export interface Direct extends InboundBasics {
  network?: "udp" | "tcp"
  override_address?: string
  override_port?: number
}
export type Mixed = InboundBasics
export type SOCKS = InboundBasics
export type HTTP = InboundBasics
export interface Shadowsocks extends InboundBasics {
  method: string
  password: string
  network?: "udp" | "tcp"
  multiplex?: iMultiplex
  managed?: boolean
}
export interface VMess extends InboundBasics {
  tls: iTls
  multiplex?: iMultiplex
  transport?: Transport
}
export interface Trojan extends InboundBasics {
  tls: iTls
  fallback?: {
    server: string
    server_port: number
  }
  multiplex?: iMultiplex
  transport?: Transport
}
export interface Naive extends InboundBasics {
  tls: iTls,
  quic_congestion_control?: "" | "bbr" | "bbr2" | "cubic" | "reno"
}
// The QUIC fields replace hysteria's own recv_window_conn, recv_window_client,
// max_conn_client and disable_mtu_discovery, which sing-box still reads but has
// deprecated.
export interface Hysteria extends InboundBasics, QuicFields {
  up_mbps: number
  down_mbps: number
  obfs?: string
}
export interface ShadowTLS extends InboundBasics {
  version: 1|2|3
  password?: string
  handshake: ShadowTLSHandShake
  handshake_for_server_name?: {
    [server_name: string]: ShadowTLSHandShake
  }
  strict_mode?: boolean
  wildcard_sni?: string
}
export interface VLESS extends InboundBasics {
  multiplex?: iMultiplex
  transport?: Transport
  tls: iTls
}

export interface AnyTls extends InboundBasics {
  padding_scheme: string[]
  tls: iTls
}
export interface TUIC extends InboundBasics, QuicFields {
  congestion_control: ""|"cubic"|"new_reno"|"bbr"
  auth_timeout?: string
  zero_rtt_handshake?: boolean
  heartbeat?: string
}
// The packet sizes apply to gecko only; left out, sing-box uses 512 and 1200
export interface Hysteria2Obfs {
  type?: "salamander" | "gecko"
  password: string
  min_packet_size?: number
  max_packet_size?: number
}
export interface Hysteria2 extends InboundBasics, QuicFields {
  up_mbps?: number
  down_mbps?: number
  obfs?: Hysteria2Obfs
  ignore_client_bandwidth?: boolean
  masquerade?: string | {
    type: string
    directory?: string
    url?: string
    rewrite_host?: boolean
    status_code?: number
    headers?: Headers[]
    content?: string
  }
  brutal_debug?: boolean
  realm?: Hysteria2Realm
}
export interface Tun extends InboundBasics {
  interface_name?: string
  address?: string[]
  mtu?: number
  udp_timeout?: string
  stack?: string
  endpoint_independent_nat?: boolean
  auto_route?: boolean
  strict_route?: boolean
  auto_redirect?: boolean
  exclude_mptcp?: boolean
  auto_redirect_iproute2_fallback_rule_index?: number
  // auto_redirect_input_mark?: string
  // auto_redirect_output_mark?: string
  route_address?: string[]
  route_exclude_address?: string[]
  // include_interface?: string[]
  // exclude_interface?: string[]
  // include_uid?: string[]
  // include_uid_range?: string[]
  // exclude_uid?: number[]
  // exclude_uid_range?: string[]
  // include_android_user?: number[]
  // include_package?: string[]
  // exclude_package?: string[]
}
export interface SnellUser {
  name?: string
  userkey: string
}
// Snell picks its extra options from the version: v5 carries obfs, v6 a mode.
export interface Snell extends InboundBasics {
  version: 5 | 6
  psk: string
  users?: SnellUser[]
  obfs_mode?: 'none' | 'http' | 'tls'
  mode?: 'default' | 'unshaped' | 'unsafe-raw'
}
export interface Cloudflared extends InboundBasics {
  token: string
  ha_connections?: number
  protocol?: 'auto' | 'quic' | 'http2' | 'h2mux'
  post_quantum?: boolean
  edge_ip_version?: 0 | 4 | 6
  datagram_version?: 'v2' | 'v3'
  grace_period?: string
  region?: string
}
export type Redirect = InboundBasics
export interface TProxy extends InboundBasics {
  network?: "udp" | "tcp"
}

// Create interfaces dynamically based on InTypes keys
type InterfaceMap = {
  direct: Direct
  mixed: Mixed
  socks: SOCKS
  http: SOCKS
  shadowsocks: Shadowsocks
  snell: Snell
  vmess: VMess
  trojan: Trojan
  naive: Naive
  hysteria: Hysteria
  shadowtls: ShadowTLS
  tuic: TUIC
  hysteria2: Hysteria2
  vless: VLESS
  anytls: AnyTls
  tun: Tun
  redirect: Redirect
  tproxy: TProxy
  cloudflared: Cloudflared
}

// Create union type from InterfaceMap
export type Inbound = InterfaceMap[keyof InterfaceMap]

// Create defaultValues object dynamically
const defaultValues: Record<InType, Inbound> = {
  direct: <Direct>{ type: InTypes.Direct },
  mixed: <Mixed>{ type: InTypes.Mixed },
  socks: <SOCKS>{ type: InTypes.SOCKS },
  http: <HTTP>{ type: InTypes.HTTP, tls_id: 0 },
  shadowsocks: <Shadowsocks>{ type: InTypes.Shadowsocks, method: 'none' },
  snell: <Snell>{ type: InTypes.Snell, version: 6 },
  vmess: <VMess>{ type: InTypes.VMess, tls_id: 0, transport: {} },
  trojan: <Trojan>{ type: InTypes.Trojan, tls_id: 0, transport: {} },
  naive: <Naive>{ type: InTypes.Naive, tls_id: 0 },
  hysteria: <Hysteria>{ type: InTypes.Hysteria, up_mbps: 100, down_mbps: 100, tls_id: 0 },
  shadowtls: <ShadowTLS>{ type: InTypes.ShadowTLS, version: 3, handshake: { server_port: 443 }, handshake_for_server_name: {} },
  tuic: <TUIC>{ type: InTypes.TUIC, congestion_control: "cubic", tls_id: 0 },
  hysteria2: <Hysteria2>{ type: InTypes.Hysteria2, tls_id: 0 },
  vless: <VLESS>{ type: InTypes.VLESS, tls_id: 0, transport: {} },
  // No padding_scheme: empty means the core default, which follows the library.
  anytls: <AnyTls>{ type: InTypes.AnyTls, tls_id: 0 },
  tun: <Tun>{ type: InTypes.Tun, mtu: 9000, stack: 'system', udp_timeout: '5m', auto_route: false },
  redirect: <Redirect>{ type: InTypes.Redirect },
  tproxy: <TProxy>{ type: InTypes.TProxy },
  cloudflared: <Cloudflared>{ type: InTypes.Cloudflared, token: '', protocol: 'auto' },
}

// Secrets sing-box requires on the inbound itself (as opposed to per-client
// credentials, which the client system fills in). They are generated whenever
// an inbound of that type is created so switching protocol never leaves an
// inbound that cannot start.
function generateSecrets(inbound: { type: InType, psk?: string, version?: number, password?: string }) {
  switch (inbound.type) {
    case InTypes.Snell:
      // sing-box requires a psk of 12-255 bytes.
      if (!inbound.psk) inbound.psk = RandomUtil.randomSeq(32)
      break
    case InTypes.ShadowTLS:
      // Only v2 carries an inbound-level password; v3 uses users.
      if (inbound.version === 2 && !inbound.password) inbound.password = RandomUtil.randomSeq(16)
      break
  }
}

export function createInbound<T extends Inbound>(type: InType,json?: Partial<T>): Inbound {
  // structuredClone, not a spread: the defaults table is module state, and a
  // spread copies only the top level, so every instance would share the nested
  // objects and arrays inside it. Editing one form then leaked into the table
  // and into every object created afterwards.
  const defaultObject: Inbound = { ...structuredClone(defaultValues[type] ?? {}), ...(json ?? {}) }
  generateSecrets(defaultObject)
  return defaultObject
}

// A clone is a new inbound on a new port. Client links are built from addrs, so
// an entry that still pointed at the source's listen port would send clients to
// the original inbound. Entries on another port (a CDN on 443, say) were set up
// that way on purpose and are kept.
export function cloneInbound(source: Inbound, tag: string, listenPort: number): Inbound {
  const copy = createInbound(source.type, {
    ...source,
    id: 0,
    tag,
    listen_port: listenPort,
    // An inbound's clients live on the client rows, so the copy starts with
    // none. With no users a mixed, socks or http inbound lets everybody in,
    // and shadowsocks and snell accept the copied key alone. Keep the clone
    // switched off until the operator has assigned clients and turns it on.
    enable: false,
  })
  if (copy.addrs) {
    copy.addrs = copy.addrs.map(addr =>
      addr.server_port === source.listen_port ? { ...addr, server_port: listenPort } : addr)
  }
  return copy
}
