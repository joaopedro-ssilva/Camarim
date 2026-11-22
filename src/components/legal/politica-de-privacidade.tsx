import Link from 'next/link'
import { NOME_DO_PRODUTO } from '@/lib/marca'
import { FORNECEDORES } from '@/lib/termos'
import { Dado, Lista, PaginaLegal, Secao, Tabela, Termo, type ItemDoIndice } from './pecas'

/**
 * Política de privacidade. Cada afirmação aqui corresponde a um comportamento
 * do código — o inventário que a sustenta está em
 * docs/REVISAO-DE-FLUXOS-E-LGPD.md. Se o sistema mudar o que guarda, por quanto
 * tempo ou com quem compartilha, este texto muda junto.
 */

const INDICE: ItemDoIndice[] = [
  { id: 'quem', titulo: 'Quem é o responsável' },
  { id: 'dois-papeis', titulo: 'Dois tipos de dado, dois papéis' },
  { id: 'quais-dados', titulo: 'Que dados tratamos' },
  { id: 'para-que', titulo: 'Para que e com que base legal' },
  { id: 'o-que-nao', titulo: 'O que não fazemos' },
  { id: 'cookies', titulo: 'Cookies e armazenamento no navegador' },
  { id: 'compartilhamento', titulo: 'Com quem os dados são compartilhados' },
  { id: 'internacional', titulo: 'Transferência para fora do Brasil' },
  { id: 'prazo', titulo: 'Por quanto tempo guardamos' },
  { id: 'seguranca', titulo: 'Como protegemos' },
  { id: 'direitos', titulo: 'Seus direitos e como exercê-los' },
  { id: 'terceiros', titulo: 'Se você foi cadastrado por uma produtora' },
  { id: 'incidentes', titulo: 'Incidentes de segurança' },
  { id: 'menores', titulo: 'Menores de idade' },
  { id: 'mudancas', titulo: 'Mudanças nesta política' },
]

const secao = (id: string) => {
  const posicao = INDICE.findIndex((item) => item.id === id)
  return { item: INDICE[posicao]!, numero: posicao + 1 }
}

export function PoliticaDePrivacidade() {
  return (
    <PaginaLegal
      titulo="Política de privacidade"
      outro={{ href: '/termos', titulo: 'Termos de uso' }}
      indice={INDICE}
      resumo={
        <Lista>
          <li>
            Da sua conta guardamos nome, e-mail, a senha cifrada e dados técnicos de acesso. Só
            para o sistema funcionar e ficar seguro.
          </li>
          <li>
            O que a produtora cadastra (DJs, equipe, fornecedores, compradores, valores) é dela.
            Nós guardamos em nome dela, e só ela e a equipe que ela convidou veem.
          </li>
          <li>
            Não vendemos dados, não temos anúncio e não usamos ferramenta de rastreamento. O
            único cookie necessário é o que mantém você conectado.
          </li>
          <li>
            Você pode pedir para ver, corrigir, levar ou apagar os seus dados pelo e-mail desta
            página.
          </li>
        </Lista>
      }
    >
      <Secao {...secao('quem')}>
        <p>
          O {NOME_DO_PRODUTO} é oferecido por <Dado campo="nome" rotulo="Razão social" />,
          inscrita sob o nº <Dado campo="documento" rotulo="CNPJ" />, com endereço em{' '}
          <Dado campo="endereco" rotulo="Endereço" />.
        </p>
        <p>
          Para qualquer assunto de privacidade, inclusive pedidos sobre os seus dados, o canal é{' '}
          <Dado campo="emailDePrivacidade" rotulo="E-mail de privacidade" />. Este é também o
          canal de comunicação com o encarregado pelo tratamento de dados pessoais.
        </p>
      </Secao>

      <Secao {...secao('dois-papeis')}>
        <p>A Lei Geral de Proteção de Dados (LGPD) distingue quem decide e quem executa:</p>
        <Lista>
          <li>
            <Termo>Dados da sua conta</Termo> (nome, e-mail, acesso): nós somos os{' '}
            <Termo>controladores</Termo>. Decidimos como são usados, e respondemos por eles.
          </li>
          <li>
            <Termo>Dados que a produtora cadastra</Termo> (pessoas, compradores, eventos,
            valores, anotações, imagens): a produtora é a <Termo>controladora</Termo>, e nós
            somos <Termo>operadores</Termo> — tratamos esses dados em nome dela e conforme o uso
            que ela faz do sistema. Os compromissos que assumimos nesse papel estão nos{' '}
            <Link href="/termos#em-seu-nome" className="text-acento underline-offset-2 hover:underline">
              termos de uso
            </Link>
            .
          </li>
        </Lista>
      </Secao>

      <Secao {...secao('quais-dados')}>
        <Tabela
          colunas={['Grupo', 'O que é', 'De onde vem']}
          linhas={[
            [
              'Conta',
              'Nome, e-mail, senha (guardada só cifrada, nunca em texto), data e versão do aceite destes documentos.',
              'Você, no cadastro e em Configurações.',
            ],
            [
              'Acesso e segurança',
              'Endereço IP, navegador e horário de cada entrada no sistema; tentativas de login e de recuperação de senha.',
              'Gerados automaticamente quando você usa o sistema.',
            ],
            [
              'Organização',
              'Nome, nome fantasia, logo, fuso horário, ajustes de tela, membros e convites (e-mail de quem foi convidado).',
              'O dono e os gestores.',
            ],
            [
              'Pessoas cadastradas',
              'Nome, tipo (DJ, equipe, promoter, fornecedor), telefone, e-mail, Instagram, chave Pix, valor padrão e observações.',
              'A produtora.',
            ],
            [
              'Eventos e dinheiro',
              'Eventos, locais, custos, receitas, pagamentos, custos fixos, estoque, divulgação planejada, foto do cartaz, e nome do comprador e anotação em vendas externas.',
              'A produtora.',
            ],
            [
              'Registro de atividade',
              'Quem criou, alterou ou excluiu o quê e quando, com o conteúdo antes e depois da mudança.',
              'Gerado automaticamente a cada mudança.',
            ],
          ]}
        />
        <p>
          Não pedimos CPF, RG, endereço pessoal, foto de pessoa nem dado sensível. Os termos de
          uso proíbem cadastrar esse tipo de dado nos campos livres.
        </p>
      </Secao>

      <Secao {...secao('para-que')}>
        <Tabela
          colunas={['Para quê', 'Dados', 'Base legal (LGPD, art. 7º)']}
          linhas={[
            [
              'Criar e manter a sua conta, deixar você entrar e recuperar a senha',
              'Conta',
              'Execução do contrato (inciso V)',
            ],
            [
              'Mandar os e-mails do sistema: confirmação de conta, troca de senha, convite',
              'Nome e e-mail',
              'Execução do contrato (inciso V)',
            ],
            [
              'Proteger contra acesso indevido e abuso (limite de tentativas, sessões)',
              'Acesso e segurança',
              'Legítimo interesse (inciso IX) e cumprimento de obrigação legal (inciso II — Marco Civil da Internet, art. 15)',
            ],
            [
              'Guardar e mostrar os dados da produtora para a equipe dela',
              'Organização, pessoas, eventos e dinheiro',
              'Tratamento em nome da produtora, que define a própria base legal',
            ],
            [
              'Registrar quem fez cada mudança, para o dono conferir',
              'Registro de atividade',
              'Legítimo interesse da produtora e nosso (segurança e prestação de contas)',
            ],
            [
              'Provar o aceite destes documentos',
              'Data e versão do aceite',
              'Cumprimento de obrigação legal e exercício regular de direitos (incisos II e VI)',
            ],
          ]}
        />
        <p>Não tomamos decisões automatizadas sobre você.</p>
      </Secao>

      <Secao {...secao('o-que-nao')}>
        <Lista>
          <li>Não vendemos nem alugamos dados.</li>
          <li>Não mostramos anúncio e não usamos os dados para publicidade.</li>
          <li>
            Não usamos ferramenta de análise de terceiros, pixel de rede social nem
            rastreamento entre sites. As fontes do sistema são servidas por nós mesmos.
          </li>
          <li>Não mostramos os dados de uma produtora para outra.</li>
        </Lista>
      </Secao>

      <Secao {...secao('cookies')}>
        <Tabela
          colunas={['Nome', 'Para quê', 'Tipo e duração']}
          linhas={[
            [
              'Sessão',
              'Manter você conectado com segurança.',
              'Necessário. Até 30 dias, ou até você sair.',
            ],
            [
              'Preferências',
              'Lembrar como você prefere ver as telas (cartaz ou tabela, pastas ou lista, densidade).',
              'Funcional. Fica só no seu navegador.',
            ],
            [
              'Tema (armazenamento local)',
              'Lembrar se você escolheu o tema claro ou escuro.',
              'Funcional. Fica só no seu navegador.',
            ],
          ]}
        />
        <p>
          Não há cookie de publicidade ou de rastreamento. Você pode apagar os cookies pelo
          navegador; sem o de sessão, você precisa entrar de novo.
        </p>
      </Secao>

      <Secao {...secao('compartilhamento')}>
        <p>
          <Termo>Dentro da organização:</Termo> os membros veem os dados da organização conforme
          o papel que o dono deu a cada um. O dono vê o registro de atividade, com o nome de quem
          fez cada mudança.
        </p>
        <p>
          <Termo>Fornecedores que nos ajudam a operar o sistema</Termo> e tratam dados só para
          isso:
        </p>
        <Tabela
          colunas={['Fornecedor', 'O que faz', 'Onde']}
          linhas={FORNECEDORES.map((fornecedor) => [fornecedor.nome, fornecedor.papel, fornecedor.onde])}
        />
        <p>
          <Termo>Autoridades:</Termo> quando a lei obrigar ou houver ordem judicial, e só o que
          for exigido.
        </p>
      </Secao>

      <Secao {...secao('internacional')}>
        <p>
          Alguns fornecedores são empresas sediadas nos Estados Unidos, e o envio de e-mail passa
          por servidores fora do Brasil. Essas transferências acontecem para executar o contrato
          com você (LGPD, art. 33, inciso IX) e com fornecedores que se comprometem por contrato
          a proteger os dados em nível compatível com a LGPD.
        </p>
      </Secao>

      <Secao {...secao('prazo')}>
        <Tabela
          colunas={['Dado', 'Por quanto tempo']}
          linhas={[
            [
              'Conta',
              'Enquanto a conta existir. Apagada na hora em que você a exclui em Configurações, ou em até 15 dias depois de um pedido por e-mail.',
            ],
            [
              'Dados da organização e registro de atividade',
              'Enquanto a organização existir. Apagados na hora em que o dono a exclui.',
            ],
            [
              'Pessoa excluída pela produtora',
              'Apagada na hora. Se já tinha custo ligado, os dados pessoais são apagados e fica só o valor contábil. Os dados pessoais saem também do registro de atividade, que guarda só quem fez a exclusão e quando. O mesmo vale para o comprador de uma venda externa excluída.',
            ],
            [
              'Registro de cada entrada (IP, navegador, data e hora)',
              'Seis meses a contar da entrada, como manda o Marco Civil da Internet (art. 15), inclusive se a conta for excluída antes. Depois disso, apagado automaticamente.',
            ],
            [
              'Tentativas de login e sessões',
              'Enquanto servem à segurança: a sessão, até você sair ou ela expirar; a contagem de tentativas, alguns minutos.',
            ],
            [
              'Aceite destes documentos',
              'Enquanto a conta existir, e pelo prazo em que possa ser exigido como prova.',
            ],
            ['Cópias de segurança', 'Até 30 dias, e então substituídas.'],
          ]}
        />
      </Secao>

      <Secao {...secao('seguranca')}>
        <Lista>
          <li>Conexão sempre protegida (HTTPS).</li>
          <li>
            Isolamento entre organizações feito no próprio banco de dados, além da aplicação: uma
            consulta de uma produtora não alcança os dados de outra.
          </li>
          <li>Senhas guardadas só em forma cifrada, que nem nós conseguimos ler.</li>
          <li>
            Limite de tentativas de entrada e de recuperação de senha; confirmação de e-mail
            antes do primeiro acesso.
          </li>
          <li>Papéis de acesso (dono, gestor, visualizador) e acesso limitado por evento.</li>
          <li>Registro de atividade que não pode ser alterado pela aplicação.</li>
          <li>Cópias de segurança do banco de dados.</li>
        </Lista>
        <p>
          Nenhum sistema é totalmente imune a falhas. Por isso também contamos com você: use uma
          senha só sua e não a compartilhe.
        </p>
      </Secao>

      <Secao {...secao('direitos')}>
        <p>
          A LGPD (art. 18) garante a você, sobre os seus dados pessoais: confirmação de que os
          tratamos e acesso a eles; correção de dado incompleto ou errado; anonimização,
          bloqueio ou eliminação do que for desnecessário ou tratado em desacordo com a lei;
          portabilidade; informação sobre com quem compartilhamos; e revisão desta política a
          qualquer momento.
        </p>
        <p>
          <Termo>No próprio sistema</Termo>, em Configurações, você corrige o seu nome, troca o
          e-mail e a senha, e exclui a sua conta; o dono baixa uma cópia de todos os dados da
          organização. Para o resto — ver tudo o que temos sobre você, por exemplo —, escreva
          para <Dado campo="emailDePrivacidade" rotulo="E-mail de privacidade" />.
          Respondemos em até 15 dias. Podemos pedir confirmação de identidade antes de atender,
          para não entregar o seu dado a outra pessoa.
        </p>
        <p>
          Se achar que não foi atendido, você também pode reclamar à Autoridade Nacional de
          Proteção de Dados (ANPD), em gov.br/anpd.
        </p>
      </Secao>

      <Secao {...secao('terceiros')}>
        <p>
          Se você é DJ, promoter, fornecedor, membro de equipe ou comprador e uma produtora
          cadastrou os seus dados aqui, quem decide sobre eles é a produtora. Fale primeiro com
          ela: ela pode corrigir ou excluir o seu cadastro pelo próprio sistema.
        </p>
        <p>
          Se não conseguir, escreva para o nosso e-mail de privacidade dizendo qual produtora
          cadastrou você. Encaminhamos o pedido a ela e ajudamos no que couber a nós.
        </p>
      </Secao>

      <Secao {...secao('incidentes')}>
        <p>
          Se houver um incidente de segurança que possa trazer risco ou dano relevante,
          comunicamos à ANPD e às pessoas afetadas nos prazos da regulamentação, dizendo o que
          aconteceu, quais dados foram afetados e o que estamos fazendo. Quando os dados forem de
          uma produtora, avisamos a produtora primeiro, para que ela também cumpra as obrigações
          dela.
        </p>
      </Secao>

      <Secao {...secao('menores')}>
        <p>
          O sistema é para maiores de 18 anos e não é feito para crianças nem adolescentes. As
          produtoras não devem cadastrar dados de menores de idade.
        </p>
      </Secao>

      <Secao {...secao('mudancas')}>
        <p>
          Quando esta política mudar de forma relevante — por exemplo, um fornecedor novo ou um
          dado novo —, avisamos com antecedência, por e-mail ou dentro do sistema. A data da
          versão vigente fica no topo da página.
        </p>
      </Secao>
    </PaginaLegal>
  )
}
