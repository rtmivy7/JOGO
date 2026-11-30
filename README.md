# VANGUARD / Morro do Sol

FPS em React e Three.js com dois mapas: a Arena original e a favela ficticia Morro do Sol.

## Jogar

1. Escolha Arena original ou Favela em colina e selecione Policia ou Favela na tela inicial.
2. Escolha o modo, o nome e o armamento inicial. A Parafal esta disponivel para os dois times.
3. Entre na operacao. Use WASD para mover, mouse para olhar e atirar, botao direito para mirar, R para recarregar, 1 a 6 para trocar de arma (6: G3 com coronha fixa) e F para inspecionar. TAB ou ESC abrem o menu.

O menu permite trocar o time, configurar graficos, brilho, sensibilidade e tamanho do HUD. Medkits, coletes e municao permanecem distribuidos pelo mapa.

Use **MAPAS / MENU INICIAL** no menu da partida para voltar a preparacao e trocar o cenario. A favela possui terreno jogavel em colina: jogadores, inimigos, suprimentos, disparos e capsulas acompanham sua altura. A Arena original permanece plana.

Ao morrer, a tela **VOCE FOI ABATIDO** oferece **REINICIAR** ou **VOLTAR AO MENU INICIAL**. Nao existe renascimento automatico. No modo online, reiniciar reposiciona o operador e mantem seu placar; nos modos locais, reinicia a operacao. O fim do cronometro mostra uma tela propria de tempo esgotado.

Todas as armas usam acabamento preto. O armamento do slot 6 agora se chama **G3**, mantendo o identificador interno `fal` para nao substituir a Parafal nem adicionar outro slot.

A **Parafal (tecla 5)** agora tem uma luneta fisica de **3x**. Botao direito do mouse ou **V** ativa o zoom e a reticula. Durante a mira, a interface fica compacta para nao cobrir a lente. A mira e interrompida ao recarregar ou trocar de arma.

## Ceu E Corpos

O cenario 3D possui nuvens em movimento, um disco solar e passaros animados. O sol e ocultado no modo noturno. No mapa Favela, uma representacao do Cristo Redentor fica sobre a montanha atras das casas.

Ao morrer, inimigos e operadores deixam um corpo com animacao de queda e a arma, o colete e a municao ao lado. O conjunto permanece por **15 segundos a partir da morte**, inclusive durante a tela de morte, troca de onda e renascimento. Os objetos se alinham ao terreno e nao contam como alvos vivos. Voltar ao menu ou trocar de mapa descarrega esses objetos. O equipamento caido e visual; os suprimentos coletaveis continuam sendo os itens sinalizados no mapa.

As mensagens online incluem um identificador da morte e a idade do corpo para evitar duplicatas e lidar com relogios diferentes entre dispositivos.

## Audio E Graficos

Cada uma das seis armas usa uma gravacao e um perfil de equalizacao proprios, com variacao sutil de altura, atenuacao de distancia e panoramica estereo. As gravacoes PCM estao embutidas no bundle em `src/audio/recordings.ts`, sem depender de downloads de audio durante a partida.

Tres reflexoes progressivamente mais suaves produzem um eco audivel apos os tiros. O eco e mais espacoso na favela e mais curto na arena, com filtros e limitacao de picos para evitar saturacao. Em **TAB > Arsenal**, ajuste o volume ou desative **Eco dos disparos**. A opcao de silenciar continua disponivel. Um transiente de reserva e usado se algum arquivo nao puder ser decodificado.

As texturas de tijolos e calcamento incluem mapas de cor e normal de 1K; o calcamento tambem usa um mapa de rugosidade. Os perfis acima do modo leve incluem suavizacao de bordas SMAA, alem das sombras e do pos-processamento configuravel. Resolucao e FPS dependem do dispositivo.

Creditos e licencas das gravacoes: `public/audio/CREDITS.txt`. Creditos e licencas das texturas: `public/textures/CREDITS.txt`. Esses documentos tambem estao acessiveis em **Como jogar**.

## Online

Convide pelo link da sala. Convidar seleciona o modo online; o link inclui o mapa escolhido. Todos precisam abrir a mesma versao do jogo e confirmar seu time. O fogo amigo e bloqueado tanto no calculo do tiro quanto na recepcao do dano. Os nascimentos ficam em lados opostos do mapa. Salas de mapas diferentes usam canais separados, mesmo quando o codigo da sala e igual.

O transporte usa WebRTC/PeerJS e relays MQTT publicos, com BroadcastChannel para abas do mesmo navegador. Esses servicos externos podem ficar indisponiveis. O status de conexao nao representa uma garantia de pareamento. Para acesso por outros dispositivos, publique o jogo em HTTPS; um link localhost so funciona no computador que o abriu. Nao compartilhe informacoes privadas nos nomes ou codigos de sala. Nao ha servidor autoritativo ou sistema antitrapaca.

Bots sao locais, inclusive quando habilitados no menu online. Para partidas exclusivamente entre amigos, mantenha os bots desativados.

## Desenvolvimento

```sh
npm install
npm run dev
npx tsc --noEmit
npm run build
```

## Verificacao

```sh
npx playwright install --with-deps chromium
npx playwright test
```

Os testes verificam equipes, protocolo, mapas, terreno, disparo e recarga, a luneta 3x, a geometria do monumento, o voo dos passaros, o prazo exato de 15 segundos dos corpos, equipamentos no chao e sincronizacao local sem duplicatas. O eco tambem e verificado renderizando um impulso em OfflineAudioContext. A validacao local nao substitui testes entre redes externas.

## Arquivos Principais

- `src/engine/favelaBuilder.ts`: arquitetura procedural deterministica, colisoes e suprimentos.
- `src/engine/originalArenaBuilder.ts`: cenario industrial original.
- `src/engine/mapConfig.ts`: alturas do terreno e pontos de nascimento.
- `src/engine/livingSky.ts`: nuvens, sol e voo dos passaros.
- `src/engine/christLandmark.ts`: montanha e monumento em 3D.
- `src/engine/corpseManager.ts`: queda, equipamento e duracao dos corpos.
- `src/components/DeathScreen.tsx`: tela final com reinicio e retorno ao menu.
- `src/utils/soundEngine.ts`: gravacoes de disparos e processamento de audio.
- `src/utils/echo.ts`: reflexoes estereo limitadas e configuraveis.
- `src/engine/parafalModel.ts`: modelo visual da Parafal inspirado na referencia enviada.
- `src/components/DeploymentLobby.tsx`: preparacao da partida e selecao de times.
- `src/utils/networkProtocol.ts`: validacao de mensagens e isolamento entre mapas e versoes.
- `src/App.tsx`: simulacao, integracao dos times, armamentos e interface.

As imagens do lobby sao ilustracoes de ambiente geradas para esta edicao. Os cenarios jogaveis sao renderizados em 3D pelo navegador.