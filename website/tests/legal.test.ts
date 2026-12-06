import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import LegalInclude from '../.vitepress/theme/components/LegalInclude.vue'
import LegalLinks from '../.vitepress/theme/components/LegalLinks.vue'

const respond = (ok: boolean, body: string) => vi.fn().mockResolvedValue({ ok, text: async () => body })

const mountInclude = (name = 'imprint') =>
  mount(LegalInclude, {
    props: { name },
    slots: { missing: '<p class="hint">Not configured</p>' }
  })

afterEach(() => vi.unstubAllGlobals())

describe('LegalInclude', () => {
  it('loads the operator snippet without caching and renders it', async () => {
    const fetchMock = respond(true, '<h2>Imprint</h2><p>Jane Doe</p>')
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mountInclude('privacy')
    expect(wrapper.text()).toBe('Loading…')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledWith('/site-legal/privacy.html', { cache: 'no-store' })
    expect(wrapper.find('h2').text()).toBe('Imprint')
    expect(wrapper.find('.hint').exists()).toBe(false)
  })

  it('shows the missing slot for a 404', async () => {
    vi.stubGlobal('fetch', respond(false, 'Not Found'))
    const wrapper = mountInclude()
    await flushPromises()
    expect(wrapper.find('.hint').text()).toBe('Not configured')
  })

  it('shows the missing slot for an empty snippet', async () => {
    vi.stubGlobal('fetch', respond(true, '  \n '))
    const wrapper = mountInclude()
    await flushPromises()
    expect(wrapper.find('.hint').exists()).toBe(true)
  })

  it('treats a full HTML document (SPA fallback page) as missing', async () => {
    vi.stubGlobal('fetch', respond(true, '\n  <!DOCTYPE html><html><body>App</body></html>'))
    const wrapper = mountInclude()
    await flushPromises()
    expect(wrapper.find('.hint').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('App')
  })

  it('accepts snippets that merely contain html tags', async () => {
    vi.stubGlobal('fetch', respond(true, '<p>Contact</p><!-- <!doctype html> in a comment -->'))
    const wrapper = mountInclude()
    await flushPromises()
    expect(wrapper.find('.hint').exists()).toBe(false)
    expect(wrapper.text()).toContain('Contact')
  })

  it('shows the missing slot on network errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const wrapper = mountInclude()
    await flushPromises()
    expect(wrapper.find('.hint').exists()).toBe(true)
  })
})

describe('LegalLinks', () => {
  it('links imprint and privacy policy', () => {
    const links = mount(LegalLinks).findAll('a')
    expect(links.map((a) => [a.text(), a.attributes('href')])).toEqual([
      ['Imprint', '/legal/imprint'],
      ['Privacy Policy', '/legal/privacy']
    ])
  })
})
