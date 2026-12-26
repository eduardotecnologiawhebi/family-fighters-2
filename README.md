# Family Fighters 2 — protótipo

Jogo de luta da família para navegador, sem instalação. Evolução do Family Fighters 3.5.

## Novidades
- **Poses novas para os 21 lutadores**, com golpes e poderes próprios.
- **Gordinho:** luta com a caneca de chopp na mão. Quando está perdendo, apela e começa a jogar chinelos.
- **Lu dentista:** arranca um dentão com o alicate. **Lucila advogada:** martelo da justiça e carimbo de CULPADO!
- **Cau chef:** arremessa cupcakes. **Ryan da calistenia:** três barras e ataque na prancha. **Xande engenheiro:** chama um caminhão.
- **Bia cheerleader:** é arremessada e mergulha no adversário. **Isabella:** solta o pinscher e a cachorrinha. **Márcio motoqueiro:** empina a moto.
- **Yo pescador competitivo:** põe o chapéu, fisga um tucunaré gigante, joga no adversário e ainda mede o peixe.
- **Piti psicóloga e vegana:** deita o adversário no divã, bate com um brócolis gigante e o gato encerra a sessão.
- **Hanako, a tia dos gatos:** chacoalha o petisco e solta uma gataria, que depois dorme em cima do adversário.
- **Miharu, a ariana cri-cri:** três broncas voadoras e uma marrada de carneiro. E no final... ela é rica.
- **Matheus e o chihuahua branco:** imprime em 3D um exército de chihuahuas de plástico.
- **Thata, a delicada:** toma chá, cheira flor... até se irritar e virar a Thatona, gigante e educadíssima.
- **Luana do hidratante:** a pele resseca, ela dá um chilique e esguicha creme até o adversário escorregar.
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
2. Bia — Arremesso da Torcida.
3. Isabella — Matilha Furiosa.
4. Márcio — Empinada Turbo.
5. Hanako — Ataque da Gataria.
6. Thata — Delicada... Só Que Não!.
7. Miharu — Sermão da Ariana.
8. Ryan — Prancha Ninja.
9. Lu — Arranca-Dente.
10. Lucila — Martelo da Justiça.
11. Marquinho — Superlatido Sônico (o cachorro aparece ao lado, sem receber ataques).
12. Batchan — Poder Ancestral. Ao vencer, chama os demais lutadores disponíveis todos ao mesmo tempo, em uma multidão, para a finalização cômica Mutirão da Batchan, sem o ajudante surpresa.
13. Piti — Sessão de Terapia.
14. Neusa — Golpe da Faixa Preta.
15. Xande — Caminhão na Pista.
16. Yo — Campeonato de Pesca.
17. Gordinho — Chinelada Voadora.
18. **Ajudante surpresa.** Personagem especial de homenagem e apoio, revelado somente quando alguém aciona Ajuda. Não ataca, não recebe dano nem é derrotado. Protege e recupera vida uma vez por rodada.

19. Cau — Chuva de Cupcakes.
20. Matheus — Exército de Chihuahuas 3D. Ao vencer a partida, aparece sua foto com a comemoração exclusiva **CHAMA!**.
21. Marcelo — Superanzol.
22. Luana — Chilique Hidratante.

