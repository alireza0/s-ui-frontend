import { Endpoint, OvpnUser } from '@/types/endpoints'

// The most bytes a QR code holds at the lowest error-correction level (version
// 40-L, byte mode). qrcode.vue throws on anything longer instead of drawing.
export const QR_MAX_BYTES = 2953

export function fitsInQrCode(text: string): boolean {
  return new TextEncoder().encode(text).length <= QR_MAX_BYTES
}

// An OpenVPN static key as the panel stores it, without the comment lines
// `openvpn --genkey` puts above the markers: they cost QR capacity and say
// nothing to the client.
function keyBlock(lines: string[] | undefined): string[] {
  return (lines ?? []).map(l => l.trim()).filter(l => l.length > 0 && !l.startsWith('#'))
}

// buildOvpnConfig writes the .ovpn a user of an openvpn-server endpoint imports.
// The redirect-gateway and DNS lines come from the endpoint's ext, which the
// panel keeps for this file alone: sing-box never sees them, so nothing is
// pushed by the server and the client applies them from its own config.
//
// What the panel only knows as a path on the server, the certificate or the
// control channel key, cannot be put in the file; a comment says what is
// missing instead, so the file is never silently incomplete.
export function buildOvpnConfig(ep: Endpoint, user: OvpnUser, fallbackHost: string): string {
  const ext = ep.ext ?? {}
  const tls = ep.tls ?? {}
  const host = (ext.server as string | undefined)?.trim() || fallbackHost
  const lines: string[] = []

  lines.push(`# ${ep.tag} - ${user.username}`)
  lines.push('client')
  lines.push('dev tun')
  lines.push(ep.network == 'tcp' ? 'proto tcp-client' : 'proto udp')
  lines.push(`remote ${host} ${ep.listen_port}`)
  lines.push('resolv-retry infinite')
  lines.push('nobind')
  lines.push('persist-key')
  lines.push('persist-tun')

  if (ep.data_ciphers?.length > 0) lines.push(`data-ciphers ${ep.data_ciphers.join(':')}`)
  if (ep.data_ciphers_fallback) lines.push(`data-ciphers-fallback ${ep.data_ciphers_fallback}`)
  if (ep.auth) lines.push(`auth ${ep.auth}`)
  if (ep.mtu) lines.push(`tun-mtu ${ep.mtu}`)

  if (ext.redirect_gateway) {
    // Without the ipv6 flag a dual-stack tunnel would carry only IPv4 and let
    // the client's IPv6 traffic leave beside it.
    const hasIPv6 = (ep.address as string[] | undefined)?.some(a => a.includes(':'))
    lines.push(hasIPv6 ? 'redirect-gateway def1 ipv6' : 'redirect-gateway def1')
  }
  const dns = ((ext.dns as string | undefined) ?? '').split(',').map(d => d.trim()).filter(d => d.length > 0)
  dns.forEach(d => lines.push(`dhcp-option DNS ${d}`))

  lines.push('auth-user-pass')
  lines.push('verb 3')

  // An unset verify_client_certificate means require on the server side.
  const verify = tls.verify_client_certificate
  if (verify == undefined || verify == 'require') {
    lines.push('# This server asks every client for a certificate: add <cert> and <key> blocks signed by its client CA')
  }

  lines.push('<auth-user-pass>')
  lines.push(user.username)
  lines.push(user.password)
  lines.push('</auth-user-pass>')

  const certificate = (tls.certificate as string[] | undefined)?.filter(l => l.trim().length > 0) ?? []
  if (certificate.length > 0) {
    lines.push('<ca>', ...certificate, '</ca>')
  } else {
    lines.push('# The server certificate is a file on the server: add the CA that signed it in a <ca> block')
  }

  const wrap = tls.control_wrap
  if (wrap?.type) {
    const key = keyBlock(wrap.key)
    if (wrap.type == 'tls_crypt_v2') {
      lines.push('# tls-crypt-v2 needs a client key made from the server key: add it in a <tls-crypt-v2> block')
    } else if (key.length == 0) {
      lines.push(`# The control channel key is a file on the server: add it in a <${wrap.type == 'tls_auth' ? 'tls-auth' : 'tls-crypt'}> block`)
    } else if (wrap.type == 'tls_auth') {
      // The client takes the opposite direction of the server; a server with
      // none set uses the key both ways, and so does its client.
      if (wrap.direction == 'server') lines.push('key-direction 1')
      if (wrap.direction == 'client') lines.push('key-direction 0')
      lines.push('<tls-auth>', ...key, '</tls-auth>')
    } else {
      lines.push('<tls-crypt>', ...key, '</tls-crypt>')
    }
  }

  return lines.join('\n') + '\n'
}
