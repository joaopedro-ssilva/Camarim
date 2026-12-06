import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FlatCompat } from '@eslint/eslintrc'
import boundaries from 'eslint-plugin-boundaries'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const compat = new FlatCompat({ baseDirectory: __dirname })

/**
 * As regras de fronteira abaixo são a versão executável da seção 4 da
 * especificação. Sem elas a arquitetura se erode em três meses.
 *
 *  1. Componente e rota nunca importam repository. Só service.
 *  2. Um módulo nunca importa o repository de outro módulo.
 *  5. domain/ não importa db/, next/ nem biblioteca de I/O.
 *
 * Sintaxe do eslint-plugin-boundaries v7 (`policies`, seletores em objeto,
 * template `{{...}}`). Para conferir que ainda está pegando de verdade:
 * importe um repository de dentro de src/app e rode `npm run lint` — tem que
 * falhar. Regra de fronteira que ninguém testa é comentário caro.
 */
const tipos = [
  'domain',
  'service',
  'repository',
  'contrato',
  'db',
  'lib',
  'componente',
  'app',
  'teste',
]

const elementos = [
  { type: 'domain', pattern: 'src/modules/*/domain', capture: ['modulo'] },
  { type: 'service', pattern: 'src/modules/*/service', capture: ['modulo'] },
  { type: 'repository', pattern: 'src/modules/*/repository', capture: ['modulo'] },
  // Precisa vir DEPOIS de domain/service/repository: o plugin classifica pela
  // primeira pasta que casa, então este pega só o que está na raiz do módulo
  // (schema.ts e types.ts).
  { type: 'contrato', pattern: 'src/modules/*', capture: ['modulo'] },
  { type: 'teste', pattern: 'src/test' },
  { type: 'db', pattern: 'src/db' },
  { type: 'lib', pattern: 'src/lib' },
  { type: 'componente', pattern: 'src/components' },
  { type: 'app', pattern: 'src/app' },
]

const de = (tipo) => [{ element: { type: tipo } }]
const para = (tipo) => ({ to: { element: { type: tipo } } })
const paraMesmoModulo = (tipo) => ({
  to: { element: { type: tipo, captured: { modulo: '{{from.captured.modulo}}' } } },
})

export default [
  {
    // faculdade/ e migracao/ existem só na máquina (.gitignore): material de
    // apresentação e dado de cliente, com scripts que não seguem as regras do app.
    ignores: [
      '.next/**', 'node_modules/**', 'src/db/migrations/**', 'next-env.d.ts', '*.config.*',
      'faculdade/**', 'migracao/**',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    plugins: { boundaries },
    settings: {
      'boundaries/include': ['src/**/*'],
      'boundaries/elements': elementos,
    },
    rules: {
      'boundaries/no-unknown-files': 'off',
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          message: '{{from.type}} não pode importar {{to.type}} (seção 4 da especificação)',
          policies: [
            {
              // domain é puro: cálculo e validação, sem I/O.
              from: de('domain'),
              allow: [para('domain'), para('lib'), para('contrato')],
            },
            {
              // service orquestra: domain e repository do PRÓPRIO módulo,
              // service dos outros módulos, nunca repository dos outros.
              from: de('service'),
              allow: [
                // domain de qualquer módulo: são funções puras, sem I/O. É o próprio
                // desenho da especificação — os cálculos vivem em
                // relatorios/domain e todo mundo usa. O que continua proibido é
                // repository de outro módulo, que é o acoplamento que importa.
                para('domain'),
                paraMesmoModulo('repository'),
                para('contrato'),
                para('service'),
                para('lib'),
                para('db'),
              ],
            },
            {
              // repository é o único lugar que fala Drizzle.
              from: de('repository'),
              allow: [para('db'), para('lib'), para('contrato'), paraMesmoModulo('domain')],
            },
            {
              // contrato descreve a forma dos dados, então pode referenciar os
              // tipos de domain (o resumo de cenário calculado, por exemplo).
              // Não pode conhecer db, app nem componente.
              from: de('contrato'),
              allow: [para('contrato'), para('lib'), para('domain')],
            },
            {
              // rota e página: service sim, repository jamais.
              from: de('app'),
              allow: [
                para('service'),
                para('contrato'),
                para('componente'),
                para('lib'),
                para('domain'),
                para('app'),
              ],
            },
            {
              // componente calcula total no cliente com domain, mas não sabe
              // que existe banco.
              from: de('componente'),
              allow: [para('componente'), para('lib'), para('contrato'), para('domain')],
            },
            {
              from: de('lib'),
              allow: [para('lib'), para('db')],
            },
            {
              from: de('db'),
              allow: [para('db'), para('lib')],
            },
            {
              from: de('teste'),
              allow: tipos.map((tipo) => para(tipo)),
            },
          ],
        },
      ],
    },
  },
  {
    // domain/ não conhece I/O nem framework.
    files: ['src/modules/*/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['next', 'next/*'], message: 'domain/ não importa Next.' },
            { group: ['react', 'react-dom'], message: 'domain/ não importa React.' },
            { group: ['drizzle-orm', 'drizzle-orm/*', 'pg'], message: 'domain/ não toca o banco.' },
            { group: ['@/db', '@/db/*'], message: 'domain/ não importa db/.' },
            { group: ['better-auth', 'better-auth/*'], message: 'domain/ não conhece autenticação.' },
          ],
        },
      ],
    },
  },
  {
    // service orquestra, mas não escreve query.
    files: ['src/modules/*/service/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['drizzle-orm', 'drizzle-orm/*'],
              message: 'Query é no repository. service só orquestra.',
            },
            {
              group: ['@/db/schema', '@/db/schema/*'],
              message: 'Tabela é assunto do repository.',
            },
          ],
        },
      ],
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
]
