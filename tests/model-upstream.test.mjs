import assert from 'node:assert/strict'
import test from 'node:test'
import { providerBaseUrl, resolvePublicAddress } from '../server/model-upstream.js'
import { loadTs } from './load-ts.mjs'

test('personal providers reject IP literals, credentials, non-HTTPS URLs and nonstandard ports', () => {
  for (const url of [
    'https://127.1/v1', 'https://2130706433/v1', 'https://[::ffff:127.0.0.1]/v1',
    'https://user:password@api.example.com/v1', 'https://api.example.com:8443/v1',
    'https://api.example.com/v1?api_key=secret', 'https://api.example.com/v1#fragment',
    'http://api.example.com/v1', 'https://localhost/v1',
  ]) assert.throws(() => providerBaseUrl(url), { status: 400 })
  assert.equal(providerBaseUrl('https://API.example.com:443/compatible/v1/'), 'https://api.example.com/compatible/v1')
})

test('a public-looking name cannot resolve to loopback, cloud metadata, or a private network', async () => {
  const target = new URL('https://api.example.com/v1/models')
  for (const address of ['127.0.0.1', '10.10.10.1', '100.100.100.200', '169.254.169.254', '192.168.1.1', '168.63.129.16', '::1']) {
    await assert.rejects(resolvePublicAddress(target, async () => ({ address })), { status: 400 })
  }
  assert.equal(await resolvePublicAddress(target, async (host, options) => {
    assert.equal(host, 'api.example.com')
    assert.equal(options.family, 4)
    return { address: '8.8.8.8' }
  }), '8.8.8.8')
})

test('all preset providers use valid public HTTPS base URLs and include ECNU', async () => {
  const { providerPresets, providerPresetGroups } = await loadTs('src/providers.ts', { mocks: { './pb': 'export const authToken = () => ""' } })
  const names = new Set()
  for (const preset of providerPresets) {
    assert.ok(!names.has(preset.name), `duplicate preset ${preset.name}`)
    names.add(preset.name)
    assert.ok(providerPresetGroups.includes(preset.group), `unknown group ${preset.group}`)
    assert.equal(providerBaseUrl(preset.baseUrl), preset.baseUrl)
  }
  const ecnu = providerPresets.find((item) => item.name === 'ECNU')
  assert.deepEqual(ecnu, { name: 'ECNU', baseUrl: 'https://chat.ecnu.edu.cn/open/api/v1', protocol: 'openai', group: '高校专属' })
})
