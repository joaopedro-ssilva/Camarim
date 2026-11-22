import { describe, expect, it } from 'vitest'
import { descreverNavegador } from './navegador'

describe('descreverNavegador', () => {
  it('reconhece os navegadores comuns', () => {
    expect(
      descreverNavegador(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome no Windows')
    expect(
      descreverNavegador(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari no iPhone')
    expect(
      descreverNavegador('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'),
    ).toBe('Firefox no Linux')
  })

  it('não confunde quem também se diz Chrome', () => {
    expect(
      descreverNavegador(
        'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0',
      ),
    ).toBe('Edge no Windows')
    expect(
      descreverNavegador(
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0 Mobile Safari/537.36',
      ),
    ).toBe('Samsung Internet no Android')
  })

  it('sem como saber, diz que não sabe', () => {
    expect(descreverNavegador(null)).toBe('Navegador desconhecido')
    expect(descreverNavegador('curl/8.0')).toBe('Navegador desconhecido')
  })
})
