# Family Fighters 2 — protótipo

Jogo de luta da família para navegador, sem instalação. Evolução do Family Fighters 3.5.

## Novidades
- **Poses novas para os 21 lutadores** (24 a 32 cada, 536 no total, mais 8 da cachorrinha).
- **Marcelo pescador:** no Superanzol ele lança a vara, fisga e puxa o adversário. Se errar, pesca só uma sardinha.
- **Neusa faixa preta:** cumprimento, pose da garça, golpe com KIAI! e tábua quebrada na vitória.
- **Cachorrinha do Marquinho:** acompanha a luta, corre no Superlatido Sônico e comemora com ele.
- Combo de 3 golpes com gancho, rasteira, voadora e arremesso; queda, quique e levantada.
- Pausa no impacto, câmera com zoom, faíscas, poeira, rastros e sons novos.
- Cenário vivo: fogo, fumaça, luzes e pétalas.
- **Batchan não perde por nocaute:** ela cai, tira um cochilo e volta dançando. Para vencer o round, derrube-a pelo menos uma vez e resista até o tempo acabar.

## Tela cheia e instalação
A luta ocupa a tela inteira em qualquer formato, vertical ou horizontal, sem cortar lutadores nem botões. O botão **Tela cheia** esconde a barra do navegador; **Instalar** cria um ícone do jogo no aparelho (no iPhone, pelo menu Compartilhar).

## Controles
| Ação | Jogador 1 | Jogador 2 |
| --- | --- | --- |
| Andar / pular / defender | A D / W / S | ← → / ↑ / ↓ |
| Soco (3 seguidos = combo) | J | B |
| Chute | K | N |
| Rasteira | S + K | ↓ + N |
| Arremesso (de perto) | S + J | ↓ + B |
| Voadora | W, depois K | ↑, depois N |
| Poder | L | M |
| Ajuda surpresa | I | H |

No modo simples (padrão), ATACAR (Espaço / Enter) alterna os golpes sozinho. ESC pausa.

## Arquivos
- `game.js`: motor do jogo. Os golpes ficam na tabela `MOVES`.
- `anim.js`: posição de cada pose nas folhas de `assets/anim/`.
- `roster.js`: nomes, poderes e atributos.

As artes foram geradas a partir de fotos da família; `assets/matheus-vitoria.webp` é uma foto original.

## Elenco e poderes
1. Claudio — Transformação Capilar (cabeleira, força e velocidade aumentadas temporariamente). Quando vence Ryan, uma cena exclusiva mostra Ryan chamando “Mamãe!”, Lucila entrando e dando um soco cômico em Claudio; o resultado da luta não muda. A fala usa a voz genérica do dispositivo, se disponível, e sempre aparece na tela.
2. Bia — Chutes Supersônicos.
3. Isabella — Pane no Sistema.
4. Márcio — Tornado de Chinelos.
5. Hanako — Chinelada Interdimensional.
6. Thata — Explosão de Bolo.
7. Miharu — Furacão de Flores.
8. Ryan — Multiplicação Ninja.
9. Lu — Tsunami Azul.
10. Lucila — Tornado do Vestido.
11. Marquinho — Superlatido Sônico (o cachorro aparece ao lado, sem receber ataques).
12. Batchan — Poder Ancestral. Ao vencer, chama os demais lutadores disponíveis todos ao mesmo tempo, em uma multidão, para a finalização cômica Mutirão da Batchan, sem o ajudante surpresa.
13. Piti — Tatuagens Vivas.
14. Neusa — Risada Supersônica.
15. Xande — Combo do Sorriso.
16. Yo — Escudo do Mestre.
17. Gordinho — Onda da Gambiarra.
18. **Ajudante surpresa.** Personagem especial de homenagem e apoio, revelado somente quando alguém aciona Ajuda. Não ataca, não recebe dano nem é derrotado. Protege e recupera vida uma vez por rodada.

19. Cau — Esferas Explosivas.
20. Matheus — Ataque Wi-Fi. Ao vencer a partida, aparece sua foto com a comemoração exclusiva **CHAMA!**.
21. Marcelo — Superanzol.
22. Luana — Olhar Hipnótico.

