# Family Fighters V3 — acesso familiar
Branch separada `v3-acesso-simples`; as versões anteriores e o GitHub Pages continuam preservados.
## Cloudflare Workers Free
- Conta e Worker exclusivos Family Fighters; D1 e Durable Objects SQLite exclusivos. Sem mudanças em DNS, cobrança ou outros serviços.
- 2 salas simultâneas, 12 novas salas/dia.
- O desafio direcionado vence após 1 hora; um alarme do Durable Object registra W.O. se o convidado autorizado não entrar. O prazo é estendido quando necessário para a luta após a entrada.
## Acesso
Celular cadastrado + senha familiar configurada no perfil do administrador; sem SMS nem cadastro público. O administrador mantém seu código exclusivo. A senha nunca deve ser incluída no repositório. Os hashes são privados no D1. Alterar a senha revoga sessões dos jogadores comuns. Uma senha compartilhada não impede que um familiar que conheça o telefone de outro entre no seu perfil.
## Modos
Campanha por lutador (20 adversários e Batchan no final), progresso local e D1; ranking familiar. Luta online com convite por link, login preservando o convite e início automático da primeira luta com ambos conectados. A vitória, derrota ou empate é registrada sem confirmação manual. O aparelho anfitrião informa o resultado; não é um sistema competitivo antitrapaça. Desconexão durante a partida cancela a luta sem registrar resultado. W.O. de ausência é contabilizado separadamente e no total do ranking.
## Implantação automática
- A ramificação de produção deve ser `v3-acesso-simples`. A V3 anterior permanece disponível para rollback.
- Build: `test -f wrangler.jsonc && node build.mjs`; deploy: `npx wrangler deploy --config wrangler.jsonc`.
- As tabelas adicionais family_settings e challenges são criadas automaticamente quando necessárias.
