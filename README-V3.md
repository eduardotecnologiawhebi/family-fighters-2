# Family Fighters V3 — ambiente experimental
Branch separada; a versão pública no GitHub Pages permanece inalterada.
## Cloudflare Workers Free
- Conta Cloudflare Family Fighters separada da conta padrão, plano Free. Worker exclusivo `family-fighters-v3` em workers.dev, sem alterar DNS.
- D1 exclusivo `family-fighters-v3`. Aplicar schema.sql antes do primeiro login.
- Durable Objects SQLite para WebSocket com hibernação.
- Deploy da branch v3-campanha-multiplayer com wrangler, build.mjs.
- Configurar Worker Free; não ativar cobrança. Limites internos: 2 salas simultâneas, 12 novas salas/dia, duração de 20 minutos.
## Acesso
Celular cadastrado + código individual entregue pelo administrador (não há SMS nem cadastro público). Códigos são armazenados como hash SHA-256 com prefixo ff3-access:. Sessões são revogadas ao bloquear ou gerar novo código. O primeiro administrador deve ser incluído diretamente no D1 com um código aleatório de 16 caracteres.
## Modos
Campanha por lutador (20 adversários, última luta Batchan), progresso local por perfil e sincronização D1; ranking familiar. Luta online com simulação no aparelho anfitrião e retransmissão WebSocket, segundo jogador envia comandos. Ambos confirmam o resultado para pontuar. Não é um sistema competitivo antitrapaça; latência e estabilidade precisam de teste entre aparelhos.

## Implantação automática
- A ramificação de produção do Worker é v3-campanha-multiplayer; previews de outras branches estão desativados.
- Build: `test -f wrangler.jsonc && node build.mjs`; deploy: `npx wrangler deploy --config wrangler.jsonc`. A compilação inicial da main foi cancelada antes de publicar o jogo.
